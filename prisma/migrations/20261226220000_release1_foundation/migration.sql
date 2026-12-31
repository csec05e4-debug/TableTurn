-- Additive Release 1.0 schema expansion (preserves all existing records).

-- Extend UserRole enum with BRD section 6 roles.
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'HEAD_CHEF';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SHIFT_LEAD';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'ORDER_DESK';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'STATION';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'PACKER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'VIEWER';

-- Extend Base with veg flag and default canonical station.
ALTER TABLE "Base"
  ADD COLUMN IF NOT EXISTS "isVeg" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "station" TEXT;

-- Extend User with optional company/outlet/station assignment.
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "companyId" TEXT,
  ADD COLUMN IF NOT EXISTS "outletId" TEXT,
  ADD COLUMN IF NOT EXISTS "assignedStation" TEXT;

CREATE INDEX IF NOT EXISTS "User_companyId_idx" ON "User"("companyId");
CREATE INDEX IF NOT EXISTS "User_outletId_idx" ON "User"("outletId");

ALTER TABLE "User"
  ADD CONSTRAINT "User_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "User"
  ADD CONSTRAINT "User_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Extend Order with company isolation, server-calculated totals, app promised time, and D-32 fields.
ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "companyId" TEXT,
  ADD COLUMN IF NOT EXISTS "subtotalPaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "taxPaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "totalPaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "appPromisedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reheatMarkedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "lateDecision" TEXT,
  ADD COLUMN IF NOT EXISTS "lateDecisionBy" TEXT,
  ADD COLUMN IF NOT EXISTS "lateDecisionAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "lateDecisionReason" TEXT;

CREATE INDEX IF NOT EXISTS "Order_companyId_status_idx" ON "Order"("companyId", "status");

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable Station
CREATE TABLE IF NOT EXISTS "Station" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "outletId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Station_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Station_outletId_name_key" ON "Station"("outletId", "name");
CREATE INDEX IF NOT EXISTS "Station_companyId_idx" ON "Station"("companyId");
ALTER TABLE "Station"
  ADD CONSTRAINT "Station_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Station"
  ADD CONSTRAINT "Station_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable BrandOutletStatus (R2 daily brand availability)
CREATE TABLE IF NOT EXISTS "BrandOutletStatus" (
  "outletId" TEXT NOT NULL,
  "brandId" TEXT NOT NULL,
  "stopped" BOOLEAN NOT NULL DEFAULT false,
  "reason" TEXT,
  "stoppedAt" TIMESTAMP(3),
  "stoppedBy" TEXT,
  CONSTRAINT "BrandOutletStatus_pkey" PRIMARY KEY ("outletId", "brandId")
);
ALTER TABLE "BrandOutletStatus"
  ADD CONSTRAINT "BrandOutletStatus_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BrandOutletStatus"
  ADD CONSTRAINT "BrandOutletStatus_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable Dish (R4, R6, R7, R12)
CREATE TABLE IF NOT EXISTS "Dish" (
  "id" TEXT NOT NULL,
  "companyId" TEXT,
  "brandId" TEXT NOT NULL,
  "sku" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "isVeg" BOOLEAN NOT NULL DEFAULT true,
  "prepMinutes" INTEGER NOT NULL DEFAULT 15,
  "packagingCode" TEXT,
  "timeSlot" TEXT,
  "sitePricePaise" INTEGER,
  "zomatoPricePaise" INTEGER,
  "swiggyPricePaise" INTEGER,
  "appPricePaise" INTEGER,
  "appPriceConflict" BOOLEAN NOT NULL DEFAULT false,
  "approved" BOOLEAN NOT NULL DEFAULT false,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Dish_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Dish_brandId_sku_key" ON "Dish"("brandId", "sku");
CREATE INDEX IF NOT EXISTS "Dish_companyId_idx" ON "Dish"("companyId");
CREATE INDEX IF NOT EXISTS "Dish_brandId_active_idx" ON "Dish"("brandId", "active");
ALTER TABLE "Dish"
  ADD CONSTRAINT "Dish_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Dish"
  ADD CONSTRAINT "Dish_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable DishBase (links dishes to canonical shared Base records)
CREATE TABLE IF NOT EXISTS "DishBase" (
  "dishId" TEXT NOT NULL,
  "baseId" TEXT NOT NULL,
  "partName" TEXT NOT NULL DEFAULT '',
  "station" TEXT NOT NULL,
  CONSTRAINT "DishBase_pkey" PRIMARY KEY ("dishId", "baseId", "partName")
);
ALTER TABLE "DishBase"
  ADD CONSTRAINT "DishBase_dishId_fkey" FOREIGN KEY ("dishId") REFERENCES "Dish"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DishBase"
  ADD CONSTRAINT "DishBase_baseId_fkey" FOREIGN KEY ("baseId") REFERENCES "Base"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable OutletDishPrice
CREATE TABLE IF NOT EXISTS "OutletDishPrice" (
  "outletId" TEXT NOT NULL,
  "dishId" TEXT NOT NULL,
  "sitePricePaise" INTEGER,
  "appPricePaise" INTEGER,
  "available" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "OutletDishPrice_pkey" PRIMARY KEY ("outletId", "dishId")
);
ALTER TABLE "OutletDishPrice"
  ADD CONSTRAINT "OutletDishPrice_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OutletDishPrice"
  ADD CONSTRAINT "OutletDishPrice_dishId_fkey" FOREIGN KEY ("dishId") REFERENCES "Dish"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable OrderAuditEvent (D-32 & handover lock audit trail)
CREATE TABLE IF NOT EXISTS "OrderAuditEvent" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "actor" TEXT NOT NULL,
  "actorRole" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderAuditEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "OrderAuditEvent_orderId_createdAt_idx" ON "OrderAuditEvent"("orderId", "createdAt");
ALTER TABLE "OrderAuditEvent"
  ADD CONSTRAINT "OrderAuditEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable MenuImportBatch & MenuImportRow (R24, R25 staging & idempotency)
CREATE TABLE IF NOT EXISTS "MenuImportBatch" (
  "id" TEXT NOT NULL,
  "companyId" TEXT,
  "fileName" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'STAGED',
  "totalRows" INTEGER NOT NULL DEFAULT 0,
  "validRows" INTEGER NOT NULL DEFAULT 0,
  "warningRows" INTEGER NOT NULL DEFAULT 0,
  "errorRows" INTEGER NOT NULL DEFAULT 0,
  "importedRows" INTEGER NOT NULL DEFAULT 0,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "committedAt" TIMESTAMP(3),
  CONSTRAINT "MenuImportBatch_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "MenuImportBatch_companyId_idx" ON "MenuImportBatch"("companyId");
ALTER TABLE "MenuImportBatch"
  ADD CONSTRAINT "MenuImportBatch_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "MenuImportRow" (
  "id" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "sheetName" TEXT NOT NULL,
  "rowNumber" INTEGER NOT NULL,
  "sku" TEXT,
  "name" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "errors" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "warnings" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "rawData" JSONB NOT NULL,
  "approved" BOOLEAN NOT NULL DEFAULT false,
  "importedAt" TIMESTAMP(3),
  CONSTRAINT "MenuImportRow_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "MenuImportRow_batchId_sheetName_rowNumber_key" ON "MenuImportRow"("batchId", "sheetName", "rowNumber");
CREATE INDEX IF NOT EXISTS "MenuImportRow_batchId_status_idx" ON "MenuImportRow"("batchId", "status");
ALTER TABLE "MenuImportRow"
  ADD CONSTRAINT "MenuImportRow_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "MenuImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
