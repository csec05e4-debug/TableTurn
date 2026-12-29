import { Router, Request, Response, RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { db, txOptions } from "./db";
import { assertCompanyScope, getSessionUser, requireRoles, ROLE_GROUPS } from "./permissions";

export const importsRouter = Router();
const route = (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => { void fn(req, res).catch(next); };

const KNOWN_STATION_ALIASES: Record<string, string> = {
  "curry": "Curry Station",
  "curry station": "Curry Station",
  "tawa": "Tawa Station",
  "tawa station": "Tawa Station",
  "veg mini": "Veg Mini Station",
  "veg mini station": "Veg Mini Station",
  "fry": "Fry Station",
  "fry station": "Fry Station",
  "fryer": "Fry Station",
  "cold": "Cold Station",
  "cold station": "Cold Station",
  "cold/assembly": "Cold Station",
  "biryani": "Biryani Station",
  "biryani station": "Biryani Station",
  "wok": "Wok Station",
  "wok station": "Wok Station",
  "grill": "Grill Station",
  "grill station": "Grill Station",
  "tandoor": "Tandoor Station",
  "chinese": "Wok Station",
  "gravy": "Curry Station",
  "assembly": "Assembly",
};

function parsePrepMinutes(raw: unknown): { minutes: number | null; warning?: string } {
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 1 && raw <= 120) return { minutes: raw };
  if (typeof raw === "string") {
    const trimmed = raw.trim().toLowerCase();
    const m = trimmed.match(/^(\d{1,3})\s*(?:m|min|mins|minutes)?$/);
    if (m) {
      const val = Number(m[1]);
      if (val >= 1 && val <= 120) {
        return { minutes: val };
      }
    }
  }
  return { minutes: null };
}

const MAX_IMPORT_ROWS = 1000;

// R24 — Stage & validate menu workbook rows without silently fixing unresolved conflicts.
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

  // Track duplicate SKUs inside the uploaded batch (e.g., BO102, BO103, BO114, WR125).
  const skuCounts = new Map<string, number>();
  for (const row of dishRows) {
    const sku = String(row.sku ?? "").trim().toUpperCase();
    if (sku) skuCounts.set(sku, (skuCounts.get(sku) || 0) + 1);
  }

  const baseVegMap = new Map<string, boolean>();
  for (const row of baseRows) {
    const name = String(row.name ?? "").trim();
    if (name) baseVegMap.set(name.toLowerCase(), row.isVeg === undefined ? true : Boolean(row.isVeg));
  }

  const stagedRows: {
    sheetName: string; rowNumber: number; sku: string | null; name: string | null;
    status: string; errors: string[]; warnings: string[]; rawData: object; approved: boolean;
  }[] = [];

  baseRows.forEach((row, idx) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const name = String(row.name ?? "").trim();
    if (!name) errors.push("Missing base name.");
    const rawStation = String(row.station ?? "").trim();
    if (!rawStation) warnings.push("Missing station; requires client confirmation.");
    else if (!KNOWN_STATION_ALIASES[rawStation.toLowerCase()]) warnings.push(`Unrecognized station alias "${rawStation}".`);
    if (name.toLowerCase() === "kadai masala") warnings.push("Kadai masala is excluded from less-oil Bowlful Fit scope.");
    const status = errors.length ? "ERROR" : warnings.length ? "WARNING" : "VALID";
    stagedRows.push({
      sheetName: "BASE_PREPS", rowNumber: Number(row.rowNumber ?? idx + 2),
      sku: null, name: name || null, status, errors, warnings, rawData: row,
      approved: status === "VALID",
    });
  });

  dishRows.forEach((row, idx) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const sku = String(row.sku ?? "").trim().toUpperCase();
    const name = String(row.name ?? "").trim();
    const brand = String(row.brand ?? "").trim();
    if (!sku) errors.push("Missing SKU.");
    else if ((skuCounts.get(sku) || 0) > 1) errors.push(`Duplicate/conflicting SKU "${sku}" in batch.`);
    if (!name) errors.push("Missing dish name.");
    if (!["Bowlful", "WrapStreet", "Desi Dabba"].includes(brand)) errors.push(`Unknown or excluded brand "${brand}".`);

    const sitePrice = row.sitePricePaise ?? row.sitePrice;
    const zomatoPrice = row.zomatoPricePaise ?? row.zomatoPrice;
    const swiggyPrice = row.swiggyPricePaise ?? row.swiggyPrice;
    if (zomatoPrice === undefined || zomatoPrice === null || zomatoPrice === "") warnings.push("Missing Zomato app price.");
    if (swiggyPrice === undefined || swiggyPrice === null || swiggyPrice === "") warnings.push("Missing Swiggy app price.");
    if (sitePrice === undefined || sitePrice === null || sitePrice === "") warnings.push("Missing own-site price.");
    if (zomatoPrice && swiggyPrice && Number(zomatoPrice) !== Number(swiggyPrice)) {
      warnings.push(`Conflicting app prices (Zomato ${zomatoPrice} vs Swiggy ${swiggyPrice}); higher price will be used pending Harish review.`);
    }
    if (!String(row.packagingCode ?? "").trim()) warnings.push("Missing packaging code.");

    const prep = parsePrepMinutes(row.prepMinutes ?? row.prepTime);
    if (prep.minutes === null) errors.push(`Invalid prep time format: "${String(row.prepMinutes ?? row.prepTime ?? "")}".`);
    else if (prep.warning) warnings.push(prep.warning);

    const linkedBases = Array.isArray(row.bases) ? row.bases.map(b => String(b).trim()).filter(Boolean) : [];
    if (!linkedBases.length) warnings.push("No base preparation linked (check thali/base metadata).");
    if (linkedBases.some(b => b.toLowerCase() === "assembly")) warnings.push(`Base lists "assembly"; requires exact base mapping.`);
    if (row.isVeg === true && linkedBases.some(b => baseVegMap.get(b.toLowerCase()) === false)) {
      errors.push("Veg/non-veg conflict: dish marked veg but links to a non-veg base.");
    }

    const status = errors.length ? "ERROR" : warnings.length ? "WARNING" : "VALID";
    stagedRows.push({
      sheetName: "ALL_BRANDS", rowNumber: Number(row.rowNumber ?? idx + 2),
      sku: sku || null, name: name || null, status, errors, warnings, rawData: row,
      approved: status === "VALID",
    });
  });

  const validRows = stagedRows.filter(r => r.status === "VALID").length;
  const warningRows = stagedRows.filter(r => r.status === "WARNING").length;
  const errorRows = stagedRows.filter(r => r.status === "ERROR").length;

  const batch = await db.menuImportBatch.create({
    data: {
      companyId: user.companyId,
      fileName,
      status: "STAGED",
      totalRows: stagedRows.length,
      validRows,
      warningRows,
      errorRows,
      createdBy: user.name || user.email,
      rows: { create: stagedRows },
    },
    include: { rows: { orderBy: [{ sheetName: "asc" }, { rowNumber: "asc" }] } },
  });

  res.status(201).json(batch);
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
importsRouter.post("/imports/:id/commit", requireRoles(...ROLE_GROUPS.menuImport), route(async (req, res) => {
  const user = getSessionUser(res);
  const batch = await db.menuImportBatch.findUnique({
    where: { id: req.params.id },
    include: { rows: { orderBy: [{ sheetName: "asc" }, { rowNumber: "asc" }] } },
  });
  if (!batch || !assertCompanyScope(user, batch.companyId)) {
    res.status(404).json({ error: "Import batch not found." }); return;
  }

  let imported = 0;
  let skipped = 0;
  let conflictSku: string | null = null;
  let skuRaceConflict = false;
  await db.$transaction(async (tx) => {
    for (const row of batch.rows) {
      if (row.status === "IMPORTED") { skipped++; continue; }
      if (row.status !== "VALID" || !row.approved) { skipped++; continue; }
      const raw = row.rawData as Record<string, unknown>;
      if (row.sheetName === "BASE_PREPS" && row.name) {
        await tx.base.upsert({
          where: { name: row.name },
          create: {
            name: row.name,
            isVeg: raw.isVeg === undefined ? true : Boolean(raw.isVeg),
            station: typeof raw.station === "string" && raw.station.trim() ? raw.station.trim() : null,
            items: Array.isArray(raw.items) ? raw.items.map(String) : [],
          },
          update: {
            isVeg: raw.isVeg === undefined ? true : Boolean(raw.isVeg),
            ...(typeof raw.station === "string" && raw.station.trim() ? { station: raw.station.trim() } : {}),
          },
        });
        await tx.menuImportRow.update({ where: { id: row.id }, data: { status: "IMPORTED", importedAt: new Date() } });
        imported++;
      } else if (row.sheetName === "ALL_BRANDS" && row.sku && row.name) {
        const brandName = String(raw.brand ?? "").trim();
        const brand = await tx.brand.findUnique({ where: { name: brandName } });
        if (!brand) { skipped++; continue; }
        const existingDish = await tx.dish.findUnique({
          where: { brandId_sku: { brandId: brand.id, sku: row.sku } },
          select: { id: true, companyId: true },
        });
        if (existingDish && (
          (batch.companyId ? existingDish.companyId !== batch.companyId : !assertCompanyScope(user, existingDish.companyId))
        )) {
          conflictSku = row.sku;
          throw new Error("SKU_COMPANY_CONFLICT");
        }
        const zomato = raw.zomatoPricePaise !== undefined ? Number(raw.zomatoPricePaise) : null;
        const swiggy = raw.swiggyPricePaise !== undefined ? Number(raw.swiggyPricePaise) : null;
        const site = raw.sitePricePaise !== undefined ? Number(raw.sitePricePaise) : null;
        const appPrice = zomato !== null && swiggy !== null ? Math.max(zomato, swiggy) : (zomato ?? swiggy ?? site);
        const prep = parsePrepMinutes(raw.prepMinutes ?? raw.prepTime).minutes ?? 15;
        const dishFields = {
          name: row.name,
          isVeg: Boolean(raw.isVeg),
          prepMinutes: prep,
          packagingCode: typeof raw.packagingCode === "string" ? raw.packagingCode.trim() : null,
          sitePricePaise: site,
          zomatoPricePaise: zomato,
          swiggyPricePaise: swiggy,
          appPricePaise: appPrice,
          approved: true,
        };
        if (existingDish) {
          const updated = await tx.dish.updateMany({
            where: {
              id: existingDish.id,
              ...(batch.companyId ? { companyId: batch.companyId } : {}),
            },
            data: dishFields,
          });
          if (updated.count === 0) {
            conflictSku = row.sku;
            throw new Error("SKU_COMPANY_CONFLICT");
          }
        } else {
          await tx.dish.create({
            data: {
              companyId: batch.companyId,
              brandId: brand.id,
              sku: row.sku,
              ...dishFields,
              appPriceConflict: zomato !== null && swiggy !== null && zomato !== swiggy,
            },
          });
        }
        await tx.menuImportRow.update({ where: { id: row.id }, data: { status: "IMPORTED", importedAt: new Date() } });
        imported++;
      } else {
        skipped++;
      }
    }
    await tx.menuImportBatch.update({
      where: { id: batch.id },
      data: {
        status: "COMMITTED",
        importedRows: { increment: imported },
        committedAt: new Date(),
      },
    });
  }, txOptions).catch((err) => {
    if (err instanceof Error && err.message === "SKU_COMPANY_CONFLICT") return;
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const target = err.meta?.target;
      const isDishBrandSku = Array.isArray(target)
        ? target.includes("brandId") && target.includes("sku")
        : typeof target === "string" && target.includes("brandId") && target.includes("sku");
      if (isDishBrandSku) {
        skuRaceConflict = true;
        return;
      }
    }
    throw err;
  });

  if (conflictSku || skuRaceConflict) {
    res.status(409).json({
      error: conflictSku
        ? `Cannot import SKU "${conflictSku}" because it is already owned by another company.`
        : "Cannot import dish because the brand/SKU is already owned by another company.",
    });
    return;
  }

  res.json({ batchId: batch.id, imported, skipped });
}));
