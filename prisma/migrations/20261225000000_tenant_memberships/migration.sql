-- Tenant membership and normalized station directory. Existing operational rows are preserved.
CREATE TYPE "StaffRole" AS ENUM ('ADMINISTRATOR','SHIFT_LEAD','ORDER_DESK','STATION','PACKER','HEAD_CHEF','VIEWER');

CREATE TABLE "CompanyMembership" (
  "userId" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "role" "StaffRole" NOT NULL DEFAULT 'VIEWER',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CompanyMembership_pkey" PRIMARY KEY ("userId","companyId")
);
CREATE TABLE "OutletMembership" (
  "userId" TEXT NOT NULL,
  "outletId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OutletMembership_pkey" PRIMARY KEY ("userId","outletId")
);
CREATE TABLE "Station" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "outletId" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Station_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CompanyMembership_companyId_role_idx" ON "CompanyMembership"("companyId","role");
CREATE INDEX "OutletMembership_outletId_idx" ON "OutletMembership"("outletId");
CREATE UNIQUE INDEX "Station_outletId_name_key" ON "Station"("outletId","name");
CREATE INDEX "Station_companyId_idx" ON "Station"("companyId");
ALTER TABLE "CompanyMembership" ADD CONSTRAINT "CompanyMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyMembership" ADD CONSTRAINT "CompanyMembership_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OutletMembership" ADD CONSTRAINT "OutletMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OutletMembership" ADD CONSTRAINT "OutletMembership_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Station" ADD CONSTRAINT "Station_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Station" ADD CONSTRAINT "Station_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "StationMembership" (
  "userId" TEXT NOT NULL,
  "stationId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StationMembership_pkey" PRIMARY KEY ("userId","stationId")
);
CREATE INDEX "StationMembership_stationId_idx" ON "StationMembership"("stationId");
ALTER TABLE "StationMembership" ADD CONSTRAINT "StationMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StationMembership" ADD CONSTRAINT "StationMembership_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "Station"("id") ON DELETE CASCADE ON UPDATE CASCADE;
