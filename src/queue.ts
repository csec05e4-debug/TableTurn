import { Queue, Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import { OrderStatus } from "@prisma/client";
import { db, txOptions } from "./db";
import { emitOrderEvent } from "./realtime";
import { commitMenuImportBatch, stageMenuImportBatch } from "./importProcessor";

export const QUEUE_NAME = "tableturn-ops";
const REMINDER_ACTION_15M = "D32_REMINDER_15M_SENT";
const REMINDER_ACTION_30M = "D32_REMINDER_30M_SENT";
const ELIGIBLE_D32_STATUSES: OrderStatus[] = [OrderStatus.READY_TO_PACK, OrderStatus.PACKED];

export type OpsJobData =
  | {
      kind: "d32.delay.check";
      orderId: string;
      companyId: string | null;
      outletId: string;
      thresholdMinutes: 15 | 30;
    }
  | {
      kind: "ops.notify";
      event: "handover:locked" | "d32:reheat" | "d32:decision";
      companyId: string | null;
      payload: Record<string, unknown>;
    }
  | {
      kind: "menu.import.stage";
      batchId: string;
      companyId: string | null;
      dishes: Record<string, unknown>[];
      bases: Record<string, unknown>[];
    }
  | {
      kind: "menu.import.commit";
      batchId: string;
      companyId: string | null;
      singleCompany: boolean;
    };

let redisClient: IORedis | null = null;
let workerRedisClient: IORedis | null = null;
let opsQueue: Queue<OpsJobData> | null = null;
let opsWorker: Worker<OpsJobData> | null = null;
let redisReady = false;
let reconciling = false;

function sanitizeError(err: unknown): string {
  if (err && typeof err === "object") {
    const code = "code" in err && typeof err.code === "string" ? err.code : "";
    const name = err instanceof Error ? err.name : "Error";
    return code ? `${name}(${code})` : name;
  }
  return "UnknownError";
}

function createRedisConnection(url: string, onReady?: () => void): IORedis {
  const client = new IORedis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: true,
    connectTimeout: 5000,
    retryStrategy: (times) => Math.min(times * 500, 5000),
  });
  client.on("ready", () => {
    redisReady = true;
    if (onReady) onReady();
  });
  client.on("close", () => {
    redisReady = false;
  });
  client.on("error", (err) => {
    redisReady = false;
    console.warn("Redis connection error:", sanitizeError(err));
  });
  return client;
}

export async function processOpsJob(job: Job<OpsJobData>): Promise<{ processed: boolean; skipped?: string }> {
  const data = job.data;
  if (data.kind === "ops.notify") {
    emitOrderEvent(data.event, data.companyId, data.payload);
    return { processed: true };
  }
  if (data.kind === "menu.import.stage") {
    await stageMenuImportBatch(data.batchId, data.dishes, data.bases);
    return { processed: true };
  }
  if (data.kind === "menu.import.commit") {
    const outcome = await commitMenuImportBatch(data.batchId, {
      companyId: data.companyId,
      singleCompany: data.singleCompany,
    });
    if (outcome.kind === "missing") return { processed: false, skipped: "batch-missing" };
    if (outcome.kind === "conflict") return { processed: false, skipped: "sku-company-conflict" };
    return { processed: true };
  }

  // d32.delay.check — DB-level idempotent reminder only; NEVER auto-reheats, auto-discards, auto-remakes, auto-cancels, auto-releases, or hands over.
  const action = data.thresholdMinutes === 15 ? REMINDER_ACTION_15M : REMINDER_ACTION_30M;
  const outcome = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${data.orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({
      where: { id: data.orderId },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        readyAt: true,
        handedOverAt: true,
        reheatMarkedAt: true,
        lateDecision: true,
        companyId: true,
        outletId: true,
      },
    });
    if (!order) return { processed: false as const, skipped: "order-missing" };
    if (order.handedOverAt || order.status === OrderStatus.HANDED_OVER) {
      return { processed: false as const, skipped: "already-handed-over" };
    }
    if (order.lateDecision === "CANCELLED") {
      return { processed: false as const, skipped: "order-cancelled" };
    }
    if (!ELIGIBLE_D32_STATUSES.includes(order.status) || !order.readyAt) {
      return { processed: false as const, skipped: "order-not-eligible" };
    }
    if (data.thresholdMinutes === 15 && order.reheatMarkedAt) {
      return { processed: false as const, skipped: "reheat-already-marked" };
    }
    if (data.thresholdMinutes === 30 && order.lateDecision) {
      return { processed: false as const, skipped: "decision-already-recorded" };
    }
    const existingReminder = await tx.orderAuditEvent.findFirst({
      where: { orderId: order.id, action },
      select: { id: true },
    });
    if (existingReminder) {
      return { processed: false as const, skipped: "reminder-already-sent" };
    }
    await tx.orderAuditEvent.create({
      data: {
        orderId: order.id,
        actor: "system-d32-reminder",
        actorRole: "SYSTEM",
        action,
        reason: data.thresholdMinutes === 15
          ? "D-32 15-minute re-heat reminder issued (no automatic action taken)."
          : "D-32 30-minute Shift Lead decision reminder issued (no automatic action taken).",
        metadata: {
          thresholdMinutes: data.thresholdMinutes,
          outletId: order.outletId,
          orderNumber: order.orderNumber,
        },
      },
    });
    return {
      processed: true as const,
      companyId: order.companyId ?? data.companyId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      outletId: order.outletId,
    };
  }, txOptions);

  if (!outcome.processed) {
    return { processed: false, skipped: outcome.skipped };
  }

  emitOrderEvent(data.thresholdMinutes === 15 ? "d32:reheat" : "d32:decision", outcome.companyId, {
    orderId: outcome.orderId,
    orderNumber: outcome.orderNumber,
    outletId: outcome.outletId,
    reminder: true,
    thresholdMinutes: data.thresholdMinutes,
  });
  return { processed: true };
}

export async function initQueues(): Promise<{ initialized: boolean; reason?: string }> {
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    return { initialized: false, reason: "REDIS_URL not configured" };
  }
  if (opsQueue && opsWorker) return { initialized: true };

  try {
    redisClient = createRedisConnection(url, () => {
      if (opsQueue && opsWorker) void reconcileMissedD32Reminders();
    });
    workerRedisClient = createRedisConnection(url);
    await Promise.all([redisClient.connect(), workerRedisClient.connect()]);

    opsQueue = new Queue<OpsJobData>(QUEUE_NAME, {
      connection: redisClient,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 1000 },
        removeOnComplete: 500,
        removeOnFail: 1000,
      },
    });

    opsWorker = new Worker<OpsJobData>(QUEUE_NAME, processOpsJob, {
      connection: workerRedisClient,
      concurrency: 5,
    });

    opsWorker.on("failed", (job, err) => {
      const attemptsMade = job?.attemptsMade ?? 0;
      const maxAttempts = job?.opts?.attempts ?? 3;
      console.warn(
        `BullMQ job failed: queue=${QUEUE_NAME} id=${job?.id ?? "unknown"} attempts=${attemptsMade}/${maxAttempts} error=${sanitizeError(err)}`
      );
      if (job && attemptsMade >= maxAttempts && (job.data.kind === "menu.import.stage" || job.data.kind === "menu.import.commit")) {
        const expectedStatus = job.data.kind === "menu.import.stage" ? "QUEUED" : "COMMITTING";
        void db.menuImportBatch.updateMany({
          where: { id: job.data.batchId, status: expectedStatus },
          data: { status: "FAILED" },
        }).catch((dbErr) => {
          console.warn("Failed to mark MenuImportBatch FAILED after exhausted retries:", sanitizeError(dbErr));
        });
      }
    });

    redisReady = true;
    await reconcileMissedD32Reminders();
    return { initialized: true };
  } catch (err) {
    console.warn("Redis/BullMQ unavailable; continuing with safe PostgreSQL-only mode:", sanitizeError(err));
    await closeQueues();
    return { initialized: false, reason: sanitizeError(err) };
  }
}

export function queueStatus() {
  return {
    configured: Boolean(process.env.REDIS_URL?.trim()),
    connected: Boolean(opsQueue && opsWorker && redisReady),
    queueName: QUEUE_NAME,
  };
}

export async function enqueueOpsJob(
  data: OpsJobData,
  opts: { jobId: string; delayMs?: number }
): Promise<{ queued: boolean; jobId?: string; reason?: string }> {
  if (!opsQueue) {
    return { queued: false, reason: "redis-unavailable" };
  }
  try {
    const job = await opsQueue.add(data.kind, data, {
      jobId: opts.jobId,
      ...(opts.delayMs && opts.delayMs > 0 ? { delay: opts.delayMs } : {}),
    });
    return { queued: true, jobId: job.id };
  } catch (err) {
    console.warn("Failed to enqueue BullMQ job:", opts.jobId, sanitizeError(err));
    return { queued: false, reason: sanitizeError(err) };
  }
}

// Schedule idempotent D-32 15-min re-heat and 30-min Shift Lead reminder jobs with observable status.
export async function scheduleD32Reminders(
  orderId: string,
  companyId: string | null,
  outletId: string,
  options?: { delay15Ms?: number; delay30Ms?: number; skip15?: boolean; skip30?: boolean }
): Promise<{ scheduled: boolean; scheduled15m: boolean; scheduled30m: boolean; reason?: string }> {
  const r15 = options?.skip15
    ? { queued: false, reason: "skipped" }
    : await enqueueOpsJob(
        { kind: "d32.delay.check", orderId, companyId, outletId, thresholdMinutes: 15 },
        { jobId: `d32-15m-${orderId}`, delayMs: options?.delay15Ms ?? 15 * 60_000 }
      );
  const r30 = options?.skip30
    ? { queued: false, reason: "skipped" }
    : await enqueueOpsJob(
        { kind: "d32.delay.check", orderId, companyId, outletId, thresholdMinutes: 30 },
        { jobId: `d32-30m-${orderId}`, delayMs: options?.delay30Ms ?? 30 * 60_000 }
      );
  const scheduled15m = Boolean(options?.skip15 || r15.queued);
  const scheduled30m = Boolean(options?.skip30 || r30.queued);
  const scheduled = scheduled15m && scheduled30m;
  return {
    scheduled,
    scheduled15m,
    scheduled30m,
    ...(!scheduled ? { reason: r15.reason || r30.reason || "redis-unavailable" } : {}),
  };
}

// Reconcile eligible D-32 orders from PostgreSQL into BullMQ on startup and Redis reconnect.
export async function reconcileMissedD32Reminders(): Promise<{ scanned: number; enqueued: number; skipped: number }> {
  if (!opsQueue || !redisReady || reconciling) {
    return { scanned: 0, enqueued: 0, skipped: 0 };
  }
  reconciling = true;
  let scanned = 0;
  let enqueued = 0;
  let skipped = 0;
  try {
    const orders = await db.order.findMany({
      where: {
        status: { in: ELIGIBLE_D32_STATUSES },
        readyAt: { not: null },
        handedOverAt: null,
      },
      select: {
        id: true,
        companyId: true,
        outletId: true,
        readyAt: true,
        reheatMarkedAt: true,
        lateDecision: true,
        auditEvents: {
          where: { action: { in: [REMINDER_ACTION_15M, REMINDER_ACTION_30M] } },
          select: { action: true },
        },
      },
      take: 500,
    });
    scanned = orders.length;
    const now = Date.now();
    for (const order of orders) {
      if (!order.readyAt) continue;
      const sent = new Set(order.auditEvents.map((e) => e.action));
      if (order.lateDecision === "CANCELLED") {
        skipped++;
        continue;
      }
      const skip15 = sent.has(REMINDER_ACTION_15M) || Boolean(order.reheatMarkedAt);
      const skip30 = sent.has(REMINDER_ACTION_30M) || Boolean(order.lateDecision);
      if (skip15 && skip30) {
        skipped++;
        continue;
      }
      const delay15Ms = Math.max(0, order.readyAt.getTime() + 15 * 60_000 - now);
      const delay30Ms = Math.max(0, order.readyAt.getTime() + 30 * 60_000 - now);
      const res = await scheduleD32Reminders(order.id, order.companyId, order.outletId, {
        delay15Ms,
        delay30Ms,
        skip15,
        skip30,
      });
      if (!skip15 && res.scheduled15m) enqueued++;
      if (!skip30 && res.scheduled30m) enqueued++;
    }
  } catch (err) {
    console.warn("D-32 reminder reconciliation failed:", sanitizeError(err));
  } finally {
    reconciling = false;
  }
  return { scanned, enqueued, skipped };
}

export async function closeQueues(): Promise<void> {
  const worker = opsWorker;
  const queue = opsQueue;
  const c1 = redisClient;
  const c2 = workerRedisClient;
  opsWorker = null;
  opsQueue = null;
  redisClient = null;
  workerRedisClient = null;
  redisReady = false;

  if (worker) await worker.close().catch(() => {});
  if (queue) await queue.close().catch(() => {});
  if (c1) await c1.quit().catch(() => c1.disconnect());
  if (c2) await c2.quit().catch(() => c2.disconnect());
}
