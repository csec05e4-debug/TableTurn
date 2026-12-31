import { Router, Request, Response, RequestHandler } from "express";
import { db } from "./db";
import { assertCompanyScope, getSessionUser, requireRoles, ROLE_GROUPS } from "./permissions";
import { enqueueOpsJob, queueStatus } from "./queue";
import { commitMenuImportBatch, stageMenuImportBatch } from "./importProcessor";

export const importsRouter = Router();
const route = (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => { void fn(req, res).catch(next); };

const MAX_IMPORT_ROWS = 1000;

// R24 — Stage & validate menu workbook rows without silently fixing unresolved conflicts.
// When Redis/BullMQ is connected, staging runs in a real background BullMQ job (HTTP 202).
// When Redis is unavailable, falls back safely to synchronous validation inside PostgreSQL (HTTP 201).
importsRouter.post("/imports/menu", requireRoles(...ROLE_GROUPS.menuImport), route(async (req, res) => {
  const user = getSessionUser(res);
  if (!user.companyId && !user.singleCompany) {
    res.status(404).json({ error: "Company not found." }); return;
  }
  const fileName = typeof req.body?.fileName === "string" ? req.body.fileName.trim().slice(0, 120) : "menu-import.xlsx";
  const dishRows: Record<string, unknown>[] = Array.isArray(req.body?.dishes) ? req.body.dishes : [];
  const baseRows: Record<string, unknown>[] = Array.isArray(req.body?.bases) ? req.body.bases : [];

  if (!dishRows.length && !baseRows.length) {
    res.status(400).json({ error: "Provide dishes and/or bases arrays to stage for validation." }); return;
  }
  if (dishRows.length > MAX_IMPORT_ROWS || baseRows.length > MAX_IMPORT_ROWS) {
    res.status(400).json({ error: `Import batch exceeds maximum of ${MAX_IMPORT_ROWS} rows per sheet.` }); return;
  }

  const batch = await db.menuImportBatch.create({
    data: {
      companyId: user.companyId,
      fileName,
      status: "QUEUED",
      totalRows: dishRows.length + baseRows.length,
      validRows: 0,
      warningRows: 0,
      errorRows: 0,
      createdBy: user.name || user.email,
    },
    include: { rows: { orderBy: [{ sheetName: "asc" }, { rowNumber: "asc" }] } },
  });

  if (queueStatus().connected) {
    const enqueued = await enqueueOpsJob(
      {
        kind: "menu.import.stage",
        batchId: batch.id,
        companyId: user.companyId,
        dishes: dishRows,
        bases: baseRows,
      },
      { jobId: `menu-stage-${batch.id}` },
    );
    if (enqueued.queued) {
      res.status(202).json({ ...batch, queued: true, jobId: enqueued.jobId });
      return;
    }
  }

  const staged = await stageMenuImportBatch(batch.id, dishRows, baseRows);
  res.status(201).json(staged);
}));

importsRouter.get("/imports/:id", requireRoles(...ROLE_GROUPS.menuImport), route(async (req, res) => {
  const user = getSessionUser(res);
  const batch = await db.menuImportBatch.findUnique({
    where: { id: req.params.id },
    include: { rows: { orderBy: [{ sheetName: "asc" }, { rowNumber: "asc" }] } },
  });
  if (!batch || !assertCompanyScope(user, batch.companyId)) {
    res.status(404).json({ error: "Import batch not found." }); return;
  }
  res.json(batch);
}));

// R25 — Idempotent commit of APPROVED VALID rows only (repeated commits never duplicate records).
// When Redis/BullMQ is connected, commit runs in a real background BullMQ job (HTTP 202).
importsRouter.post("/imports/:id/commit", requireRoles(...ROLE_GROUPS.menuImport), route(async (req, res) => {
  const user = getSessionUser(res);
  const batch = await db.menuImportBatch.findUnique({
    where: { id: req.params.id },
    select: { id: true, companyId: true, status: true, importedRows: true, totalRows: true },
  });
  if (!batch || !assertCompanyScope(user, batch.companyId)) {
    res.status(404).json({ error: "Import batch not found." }); return;
  }
  if (batch.status === "COMMITTED") {
    res.json({ batchId: batch.id, imported: 0, skipped: batch.totalRows, status: "COMMITTED" });
    return;
  }

  if (queueStatus().connected) {
    await db.menuImportBatch.updateMany({
      where: { id: batch.id, status: "STAGED" },
      data: { status: "COMMITTING" },
    });
    const enqueued = await enqueueOpsJob(
      {
        kind: "menu.import.commit",
        batchId: batch.id,
        companyId: user.companyId,
        singleCompany: Boolean(user.singleCompany),
      },
      { jobId: `menu-commit-${batch.id}` },
    );
    if (enqueued.queued) {
      res.status(202).json({ batchId: batch.id, queued: true, jobId: enqueued.jobId, status: "COMMITTING" });
      return;
    }
  }

  const outcome = await commitMenuImportBatch(batch.id, {
    companyId: user.companyId,
    singleCompany: Boolean(user.singleCompany),
  });
  if (outcome.kind === "missing") {
    res.status(404).json({ error: "Import batch not found." }); return;
  }
  if (outcome.kind === "conflict") {
    res.status(409).json({
      error: outcome.conflictSku
        ? `Cannot import SKU "${outcome.conflictSku}" because it is already owned by another company.`
        : "Cannot import dish because the brand/SKU is already owned by another company.",
    });
    return;
  }
  res.json({ batchId: outcome.batchId, imported: outcome.imported, skipped: outcome.skipped });
}));
