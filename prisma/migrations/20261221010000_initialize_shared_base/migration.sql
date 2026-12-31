-- Add only missing shared reference data; preserve existing IDs and availability.
INSERT INTO "Base" ("id", "name")
VALUES (md5(random()::text || clock_timestamp()::text), 'Veg Mini')
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "Brand" ("id", "name")
SELECT md5(random()::text || clock_timestamp()::text || name), name
FROM (VALUES ('Bowlful'), ('WrapStreet'), ('Desi Dabba')) AS names(name)
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "BrandBase" ("brandId", "baseId")
SELECT b.id, v.id FROM "Brand" b CROSS JOIN "Base" v
WHERE b.name IN ('Bowlful', 'WrapStreet', 'Desi Dabba') AND v.name = 'Veg Mini'
ON CONFLICT DO NOTHING;
