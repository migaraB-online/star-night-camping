-- CreateTable
CREATE TABLE "SentReport" (
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SentReport_pkey" PRIMARY KEY ("year","month")
);
