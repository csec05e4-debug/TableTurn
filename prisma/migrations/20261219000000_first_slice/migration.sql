CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Outlet" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Outlet_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Brand" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Base" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "Base_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "BrandBase" (
    "brandId" TEXT NOT NULL,
    "baseId" TEXT NOT NULL,
    CONSTRAINT "BrandBase_pkey" PRIMARY KEY ("brandId", "baseId")
);
CREATE TABLE "OutletBaseStatus" (
    "outletId" TEXT NOT NULL,
    "baseId" TEXT NOT NULL,
    "soldOut" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "OutletBaseStatus_pkey" PRIMARY KEY ("outletId", "baseId")
);
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Session" (
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Session_pkey" PRIMARY KEY ("tokenHash")
);
CREATE UNIQUE INDEX "Brand_name_key" ON "Brand"("name");
CREATE UNIQUE INDEX "Base_name_key" ON "Base"("name");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "Outlet_companyId_idx" ON "Outlet"("companyId");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
ALTER TABLE "Outlet" ADD CONSTRAINT "Outlet_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BrandBase" ADD CONSTRAINT "BrandBase_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BrandBase" ADD CONSTRAINT "BrandBase_baseId_fkey" FOREIGN KEY ("baseId") REFERENCES "Base"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OutletBaseStatus" ADD CONSTRAINT "OutletBaseStatus_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OutletBaseStatus" ADD CONSTRAINT "OutletBaseStatus_baseId_fkey" FOREIGN KEY ("baseId") REFERENCES "Base"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
