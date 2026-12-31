const test = require("node:test");
const assert = require("node:assert/strict");
const { PrismaClient } = require("@prisma/client");

// Run against a disposable database after running the demo seed twice.
test("demo seed is unique and linked", async () => {
  const db = new PrismaClient();
  try {
    assert.equal(await db.company.count({ where: { name: "Bowlful Kitchens Pvt. Ltd." } }), 1);
    const company = await db.company.findFirst({ where: { name: "Bowlful Kitchens Pvt. Ltd." } });
    for (const name of ["HSR", "Whitefield"]) {
      assert.equal(await db.outlet.count({ where: { companyId: company.id, name } }), 1);
    }
    assert.equal(await db.base.count({ where: { name: "Veg Mini" } }), 1);
    const base = await db.base.findUnique({ where: { name: "Veg Mini" }, include: { brands: { include: { brand: true } } } });
    assert.deepEqual(base.items, ["Dal", "Sabzi", "Rice", "Roti"]);
    assert.deepEqual(base.brands.map(x => x.brand.name).sort(), ["Bowlful", "Desi Dabba", "WrapStreet"]);
  } finally { await db.$disconnect(); }
});
