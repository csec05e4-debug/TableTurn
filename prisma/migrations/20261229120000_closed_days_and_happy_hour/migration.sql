-- Additive migration: ClosedDaySnapshot, ClosedDayAdjustment, HappyHourRule, and Order Happy Hour discount columns.
-- Non-destructive: preserves all existing rows and tables.

ALTER TABLE "Order" ADD COLUMN "discountPaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN "happyHourRuleId" TEXT;
ALTER TABLE "Order" ADD COLUMN "happyHourName" TEXT;

CREATE TABLE "ClosedDaySnapshot" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "outletId" TEXT,
    "businessDate" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "totalOrders" INTEGER NOT NULL DEFAULT 0,
    "cancelledOrders" INTEGER NOT NULL DEFAULT 0,
    "totalSalesPaise" INTEGER NOT NULL DEFAULT 0,
    "lateOrders" INTEGER NOT NULL DEFAULT 0,
    "avgPrepSeconds" INTEGER,
    "avgReadyToHandoverSeconds" INTEGER,
    "bySource" JSONB NOT NULL,
    "byBrand" JSONB NOT NULL,
    "closedBy" TEXT NOT NULL,
    "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClosedDaySnapshot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClosedDayAdjustment" (
    "id" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "deltaOrders" INTEGER NOT NULL DEFAULT 0,
    "deltaCancelledOrders" INTEGER NOT NULL DEFAULT 0,
    "deltaSalesPaise" INTEGER NOT NULL DEFAULT 0,
    "deltaLateOrders" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "adjustedBy" TEXT NOT NULL,
    "adjustedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClosedDayAdjustment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HappyHourRule" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "outletId" TEXT,
    "brandId" TEXT,
    "dishId" TEXT,
    "name" TEXT NOT NULL,
    "discountType" TEXT NOT NULL,
    "discountValue" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "daysOfWeek" INTEGER[] DEFAULT ARRAY[0, 1, 2, 3, 4, 5, 6]::INTEGER[],
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HappyHourRule_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClosedDaySnapshot_scopeKey_key" ON "ClosedDaySnapshot"("scopeKey");
CREATE INDEX "ClosedDaySnapshot_companyId_businessDate_idx" ON "ClosedDaySnapshot"("companyId", "businessDate");
CREATE INDEX "ClosedDaySnapshot_outletId_businessDate_idx" ON "ClosedDaySnapshot"("outletId", "businessDate");
CREATE INDEX "ClosedDayAdjustment_snapshotId_idx" ON "ClosedDayAdjustment"("snapshotId");
CREATE INDEX "ClosedDayAdjustment_companyId_idx" ON "ClosedDayAdjustment"("companyId");
CREATE INDEX "HappyHourRule_companyId_active_idx" ON "HappyHourRule"("companyId", "active");
CREATE INDEX "HappyHourRule_outletId_brandId_dishId_idx" ON "HappyHourRule"("outletId", "brandId", "dishId");

ALTER TABLE "ClosedDayAdjustment" ADD CONSTRAINT "ClosedDayAdjustment_snapshotId_fkey"
    FOREIGN KEY ("snapshotId") REFERENCES "ClosedDaySnapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
