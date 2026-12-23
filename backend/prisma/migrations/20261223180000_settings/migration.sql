-- CreateTable
CREATE TABLE "Settings" (
    "id" SERIAL NOT NULL,
    "holdHours" INTEGER NOT NULL,
    "advancePercent" INTEGER NOT NULL,
    "depositPercent" INTEGER NOT NULL,
    "refundRules" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Settings_pkey" PRIMARY KEY ("id")
);


-- The rules agreed with the client. They still have to choose how much a cancelled booking gives back.
INSERT INTO "Settings" ("holdHours", "advancePercent", "depositPercent", "refundRules")
VALUES (48, 30, 10, '[]');
