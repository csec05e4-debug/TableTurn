import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/password";

const db = new PrismaClient();

async function main() {
  const email = process.env.SEED_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_PASSWORD;
  if ((email || password) && (!email || !password || password.length < 12 || password.length > 1024 ||
    email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new Error("Set SEED_EMAIL and SEED_PASSWORD together. Use a valid email and a password of 12–1024 characters.");
  }
  const passwordHash = password ? await hashPassword(password) : undefined;
  await db.$transaction(async (tx) => {
    // Serialize seed runs across processes without modifying existing operational data.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(76412031)::text`;
    const base = await tx.base.upsert({
      where: { name: "Veg Mini" },
      create: { name: "Veg Mini", items: ["Dal", "Sabzi", "Rice", "Roti"] },
      update: { items: ["Dal", "Sabzi", "Rice", "Roti"] },
    });
    for (const name of ["Bowlful", "WrapStreet", "Desi Dabba"]) {
      const brand = await tx.brand.upsert({ where: { name }, create: { name }, update: {} });
      await tx.brandBase.upsert({
        where: { brandId_baseId: { brandId: brand.id, baseId: base.id } },
        create: { brandId: brand.id, baseId: base.id }, update: {},
      });
    }
    if (process.env.SEED_DEMO === "true") {
      const company = await tx.company.findFirst({ where: { name: "Bowlful Kitchens Pvt. Ltd." }, orderBy: { createdAt: "asc" } })
        ?? await tx.company.create({ data: { name: "Bowlful Kitchens Pvt. Ltd." } });
      for (const brandName of ["Bowlful", "WrapStreet", "Desi Dabba"]) {
        const brand = await tx.brand.findUniqueOrThrow({ where: { name: brandName } });
        await tx.companyBrand.upsert({
          where: { companyId_brandId: { companyId: company.id, brandId: brand.id } },
          create: { companyId: company.id, brandId: brand.id }, update: {},
        });
      }
      for (const name of ["HSR", "Whitefield"]) {
        const outlet = await tx.outlet.findFirst({ where: { companyId: company.id, name } })
          ?? await tx.outlet.create({ data: { companyId: company.id, name } });
        await tx.outletBaseStatus.upsert({
          where: { outletId_baseId: { outletId: outlet.id, baseId: base.id } },
          create: { outletId: outlet.id, baseId: base.id, soldOut: false }, update: {},
        });
      }
    }
    // Bootstrap once. Later role changes must be made through Access management.
    if (email && password && passwordHash && await tx.user.count({ where: { role: "ADMIN" } }) === 0) {
      const existing = await tx.user.findUnique({ where: { email } });
      if (existing) {
        throw new Error("Seed administrator email already belongs to an account. Use a new email for bootstrap.");
      } else {
        await tx.user.create({ data: { email, passwordHash, role: "ADMIN" } });
      }
    }
  });
}

main().catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => db.$disconnect());
