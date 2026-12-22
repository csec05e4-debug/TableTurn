ALTER TABLE "Base"
ADD COLUMN "items" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "Base"
SET "items" = ARRAY['Dal', 'Sabzi', 'Rice', 'Roti']::TEXT[]
WHERE "name" = 'Veg Mini';
