-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('DIRECT', 'PHONE', 'ZOMATO', 'SWIGGY');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('NEW', 'IN_KITCHEN', 'READY_TO_PACK', 'PACKED', 'HANDED_OVER');

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "source" "OrderSource" NOT NULL DEFAULT 'DIRECT',
    "appOrderNo" TEXT,
    "outletId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'IN_KITCHEN',
    "handoverCodeHash" TEXT NOT NULL,
    "handoverCodeMasked" TEXT NOT NULL,
    "handoverAttempts" INTEGER NOT NULL DEFAULT 0,
    "handoverLocked" BOOLEAN NOT NULL DEFAULT false,
    "promisedAt" TIMESTAMP(3) NOT NULL,
    "readyAt" TIMESTAMP(3),
    "packedAt" TIMESTAMP(3),
    "packedBy" TEXT,
    "handedOverAt" TIMESTAMP(3),
    "readyToHandoverSec" INTEGER,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "baseId" TEXT,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "isVeg" BOOLEAN NOT NULL DEFAULT true,
    "prepMinutes" INTEGER NOT NULL DEFAULT 15,
    "station" TEXT NOT NULL,
    "packed" BOOLEAN NOT NULL DEFAULT false,
    "packedAt" TIMESTAMP(3),

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StationTicket" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "station" TEXT NOT NULL,
    "baseName" TEXT NOT NULL,
    "dishName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "brandName" TEXT NOT NULL,
    "promisedAt" TIMESTAMP(3) NOT NULL,
    "ready" BOOLEAN NOT NULL DEFAULT false,
    "readyAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StationTicket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Order_source_appOrderNo_key" ON "Order"("source", "appOrderNo");

-- CreateIndex
CREATE INDEX "Order_outletId_status_idx" ON "Order"("outletId", "status");

-- CreateIndex
CREATE INDEX "Order_brandId_idx" ON "Order"("brandId");

-- CreateIndex
CREATE INDEX "Order_promisedAt_idx" ON "Order"("promisedAt");

-- CreateIndex
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "StationTicket_orderItemId_key" ON "StationTicket"("orderItemId");

-- CreateIndex
CREATE INDEX "StationTicket_station_ready_promisedAt_idx" ON "StationTicket"("station", "ready", "promisedAt");

-- CreateIndex
CREATE INDEX "StationTicket_orderId_idx" ON "StationTicket"("orderId");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_baseId_fkey" FOREIGN KEY ("baseId") REFERENCES "Base"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StationTicket" ADD CONSTRAINT "StationTicket_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StationTicket" ADD CONSTRAINT "StationTicket_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
