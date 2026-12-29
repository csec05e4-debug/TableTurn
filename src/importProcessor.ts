import { Prisma } from "@prisma/client";
import { db, txOptions } from "./db";

export const KNOWN_STATION_ALIASES: Record<string, string> = {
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

export function parsePrepMinutes(raw: unknown): { minutes: number | null; warning?: string } {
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

export function buildStagedImportRows(
  dishRows: Record<string, unknown>[],
  baseRows: Record<string, unknown>[],
) {
  const skuCounts = new Map<string, number>();
  for (const row of dishRows) {
    const sku = String(row.sku ?? "").trim().toUpperCase();
    if (sku) skuCounts.set(sku, (skuCounts.get(sku) || 0) + 1);
  }

  const baseVegMap = new Map<string, boolean>();
  for (const row of baseRows) {
    const name = String(row.name ?? "").trim();
    if (name) baseVegMap.set(name.toLowerCase(), row.isVeg === undefined ? true : row.isVeg === true);
  }

  const stagedRows: {
    sheetName: string; rowNumber: number; sku: string | null; name: string | null;
    status: string; errors: string[]; warnings: string[]; rawData: Prisma.InputJsonValue; approved: boolean;
  }[] = [];

  baseRows.forEach((row, idx) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const name = String(row.name ?? "").trim();
    if (!name) errors.push("Missing base name.");
    if (row.isVeg !== undefined && typeof row.isVeg !== "boolean") errors.push("Base isVeg must be a boolean.");
    const rawStation = String(row.station ?? "").trim();
    if (!rawStation) warnings.push("Missing station; requires client confirmation.");
    else if (!KNOWN_STATION_ALIASES[rawStation.toLowerCase()]) warnings.push(`Unrecognized station alias "${rawStation}".`);
    if (name.toLowerCase() === "kadai masala") warnings.push("Kadai masala is excluded from less-oil Bowlful Fit scope.");
    const status = errors.length ? "ERROR" : warnings.length ? "WARNING" : "VALID";
    stagedRows.push({
      sheetName: "BASE_PREPS", rowNumber: Number(row.rowNumber ?? idx + 2),
      sku: null, name: name || null, status, errors, warnings, rawData: row as Prisma.InputJsonValue,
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
    if (typeof row.isVeg !== "boolean") errors.push("Dish isVeg must be a boolean.");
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
      sku: sku || null, name: name || null, status, errors, warnings, rawData: row as Prisma.InputJsonValue,
      approved: status === "VALID",
    });
  });

  const validRows = stagedRows.filter(r => r.status === "VALID").length;
  const warningRows = stagedRows.filter(r => r.status === "WARNING").length;
  const errorRows = stagedRows.filter(r => r.status === "ERROR").length;
  return { stagedRows, validRows, warningRows, errorRows };
}

/**
 * Idempotent BullMQ/sync staging processor.
 * Uses skipDuplicates on (batchId, sheetName, rowNumber) so retries never duplicate rows.
 */
export async function stageMenuImportBatch(
  batchId: string,
  dishRows: Record<string, unknown>[],
  baseRows: Record<string, unknown>[],
) {
  const { stagedRows, validRows, warningRows, errorRows } = buildStagedImportRows(dishRows, baseRows);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "MenuImportBatch" WHERE "id" = ${batchId} FOR UPDATE`;
    const existing = await tx.menuImportBatch.findUnique({ where: { id: batchId }, select: { status: true } });
    if (!existing) throw new Error("Import batch not found.");
    if (existing.status === "STAGED" || existing.status === "COMMITTED") {
      return tx.menuImportBatch.findUniqueOrThrow({
        where: { id: batchId },
        include: { rows: { orderBy: [{ sheetName: "asc" }, { rowNumber: "asc" }] } },
      });
    }
    if (stagedRows.length > 0) {
      await tx.menuImportRow.createMany({
        data: stagedRows.map(r => ({ ...r, batchId })),
        skipDuplicates: true,
      });
    }
    return tx.menuImportBatch.update({
      where: { id: batchId },
      data: {
        status: "STAGED",
        totalRows: stagedRows.length,
        validRows,
        warningRows,
        errorRows,
      },
      include: { rows: { orderBy: [{ sheetName: "asc" }, { rowNumber: "asc" }] } },
    });
  }, txOptions);
}

export type CommitImportResult =
  | { kind: "ok"; batchId: string; imported: number; skipped: number }
  | { kind: "missing" }
  | { kind: "conflict"; conflictSku: string | null };

/**
 * Idempotent, concurrency-safe commit processor for APPROVED VALID rows.
 * Locks the MenuImportBatch row FOR UPDATE so repeated or concurrent jobs never duplicate records.
 */
export async function commitMenuImportBatch(
  batchId: string,
  scope: { companyId: string | null; singleCompany: boolean },
): Promise<CommitImportResult> {
  const canAccessCompany = (targetCompanyId: string | null) => {
    if (scope.companyId) return targetCompanyId === scope.companyId;
    return scope.singleCompany;
  };

  let imported = 0;
  let skipped = 0;
  let missing = false;
  let conflictSku: string | null = null;
  let skuRaceConflict = false;

  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "MenuImportBatch" WHERE "id" = ${batchId} FOR UPDATE`;
    const batch = await tx.menuImportBatch.findUnique({
      where: { id: batchId },
      include: { rows: { orderBy: [{ sheetName: "asc" }, { rowNumber: "asc" }] } },
    });
    if (!batch || !canAccessCompany(batch.companyId)) {
      missing = true;
      return;
    }

    for (const row of batch.rows) {
      if (row.status === "IMPORTED") { skipped++; continue; }
      if (row.status !== "VALID" || !row.approved) { skipped++; continue; }
      const raw = row.rawData as Record<string, unknown>;
      if (row.sheetName === "BASE_PREPS" && row.name) {
        await tx.base.upsert({
          where: { name: row.name },
          create: {
            name: row.name,
            isVeg: raw.isVeg === undefined ? true : raw.isVeg === true,
            station: typeof raw.station === "string" && raw.station.trim() ? raw.station.trim() : null,
            items: Array.isArray(raw.items) ? raw.items.map(String) : [],
          },
          update: {
            isVeg: raw.isVeg === undefined ? true : raw.isVeg === true,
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
          (batch.companyId ? existingDish.companyId !== batch.companyId : !canAccessCompany(existingDish.companyId))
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
          isVeg: raw.isVeg === true,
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

  if (missing) return { kind: "missing" };
  if (conflictSku || skuRaceConflict) {
    await db.menuImportBatch.updateMany({
      where: { id: batchId, status: { in: ["STAGED", "COMMITTING"] } },
      data: { status: "FAILED" },
    }).catch(() => {});
    return { kind: "conflict", conflictSku };
  }
  return { kind: "ok", batchId, imported, skipped };
}
