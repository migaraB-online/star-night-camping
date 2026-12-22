import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '../generated/prisma/client.js';

export const createPrisma = (connectionString: string) =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 10_000 }),
  });

export type Database = ReturnType<typeof createPrisma>;

/** The open transaction inside `prisma.$transaction`. The normal client also fits. */
export type Transaction = Prisma.TransactionClient;
