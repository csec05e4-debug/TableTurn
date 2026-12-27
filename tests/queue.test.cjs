const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");

test("queue degrades safely when REDIS_URL is unset", async () => {
  const prev = process.env.REDIS_URL;
  delete process.env.REDIS_URL;
  try {
    const q = require("../dist/queue.js");
    const init = await q.initQueues();
    assert.equal(init.initialized, false);
    const status = q.queueStatus();
    assert.equal(status.configured, false);
    assert.equal(status.connected, false);
    const res = await q.enqueueOpsJob(
      { kind: "ops.notify", event: "handover:locked", companyId: "c1", payload: { orderId: "o1" } },
      { jobId: "test-unavail-" + randomBytes(4).toString("hex") }
    );
    assert.equal(res.queued, false);
    assert.equal(res.reason, "redis-unavailable");
    await q.closeQueues();
  } finally {
    if (prev !== undefined) process.env.REDIS_URL = prev;
  }
});

test("queue handles unreachable REDIS_URL safely without crashing", async () => {
  const prev = process.env.REDIS_URL;
  process.env.REDIS_URL = "redis://127.0.0.1:16399";
  try {
    const q = require("../dist/queue.js");
    const init = await q.initQueues();
    assert.equal(init.initialized, false);
    assert.equal(q.queueStatus().connected, false);
    await q.closeQueues();
  } finally {
    if (prev === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = prev;
  }
});

const redisUrl = process.env.TEST_REDIS_URL;
if (redisUrl) {
  test("BullMQ queues, processes, deduplicates by jobId, and retries transient failures", { timeout: 30000 }, async () => {
    const { Queue, Worker } = require("bullmq");
    const IORedis = require("ioredis");
    const qName = "tableturn-test-" + randomBytes(4).toString("hex");
    const c1 = new IORedis(redisUrl, { maxRetriesPerRequest: null });
    const c2 = new IORedis(redisUrl, { maxRetriesPerRequest: null });
    const queue = new Queue(qName, {
      connection: c1,
      defaultJobOptions: { attempts: 3, backoff: { type: "exponential", delay: 100 } },
    });

    const processedIds = [];
    let flakyAttempts = 0;
    let worker;
    try {
      worker = new Worker(
        qName,
        async (job) => {
          if (job.name === "flaky") {
            flakyAttempts++;
            if (flakyAttempts < 2) throw new Error("Transient simulated failure");
          }
          processedIds.push(job.id);
          return { ok: true };
        },
        { connection: c2, concurrency: 2 }
      );

      // 1. Idempotency: enqueueing the exact same jobId twice runs only once.
      const dedupId = "dedup-" + randomBytes(4).toString("hex");
      await queue.add("notify", { ok: 1 }, { jobId: dedupId });
      await queue.add("notify", { ok: 1 }, { jobId: dedupId });

      // 2. Retry/backoff: fails attempt #1, succeeds on attempt #2.
      const flakyId = "flaky-" + randomBytes(4).toString("hex");
      await queue.add("flaky", { ok: 2 }, { jobId: flakyId });

      for (let i = 0; i < 60; i++) {
        if (processedIds.includes(dedupId) && processedIds.includes(flakyId)) break;
        await new Promise((r) => setTimeout(r, 100));
      }

      assert.equal(processedIds.filter((id) => id === dedupId).length, 1, "Duplicate jobId must be processed exactly once");
      assert.equal(flakyAttempts, 2, "Transient failure must retry once and succeed on attempt 2");
      assert.ok(processedIds.includes(flakyId));
    } finally {
      if (worker) await worker.close();
      await queue.obliterate({ force: true }).catch(() => {});
      await queue.close();
      await c1.quit();
      await c2.quit();
    }
  });
}
