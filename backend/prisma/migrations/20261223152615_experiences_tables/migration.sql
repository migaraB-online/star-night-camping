-- CreateTable
CREATE TABLE "SafariRoute" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "pickupPoints" TEXT[],
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SafariRoute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SafariSlot" (
    "id" UUID NOT NULL,
    "routeId" UUID NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "seats" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SafariSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TukTuk" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "seats" INTEGER NOT NULL DEFAULT 3,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TukTuk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Driver" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Driver_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampingPackage" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "included" TEXT[],
    "pricePerPerson" INTEGER NOT NULL,
    "minGuests" INTEGER NOT NULL DEFAULT 1,
    "maxGuests" INTEGER NOT NULL DEFAULT 8,
    "capacityPerDate" INTEGER NOT NULL DEFAULT 8,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "CampingPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExtraService" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ExtraService_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SafariRoute_name_key" ON "SafariRoute"("name");

-- CreateIndex
CREATE INDEX "SafariSlot_startsAt_idx" ON "SafariSlot"("startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "SafariSlot_routeId_startsAt_key" ON "SafariSlot"("routeId", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "TukTuk_name_key" ON "TukTuk"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Driver_phone_key" ON "Driver"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "CampingPackage_name_key" ON "CampingPackage"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ExtraService_name_key" ON "ExtraService"("name");

-- AddForeignKey
ALTER TABLE "SafariSlot" ADD CONSTRAINT "SafariSlot_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "SafariRoute"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
