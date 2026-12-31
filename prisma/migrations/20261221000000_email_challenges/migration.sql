CREATE TABLE "EmailChallenge" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT,
    "codeHash" TEXT,
    "resetHash" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "EmailChallenge_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EmailChallenge_email_purpose_key" ON "EmailChallenge"("email", "purpose");
CREATE UNIQUE INDEX "EmailChallenge_resetHash_key" ON "EmailChallenge"("resetHash");
