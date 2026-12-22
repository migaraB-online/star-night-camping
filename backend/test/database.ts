import 'dotenv/config';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import type { TestProject } from 'vitest/node';
import { createPrisma } from '../src/lib/prisma.js';

declare module 'vitest' {
  interface ProvidedContext {
    databaseUrl: string;
  }
}

/** Creates an empty database for this test run and drops it afterwards. Your own data is not touched. */
export default async function setup(project: TestProject) {
  const source = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!source)
    throw new Error('DATABASE_URL is not set. Copy backend/.env.example to backend/.env.');

  const name = `test_${randomBytes(6).toString('hex')}`;
  const url = new URL(source);
  url.pathname = `/${name}`;

  const run = async (sql: string) => {
    const admin = createPrisma(source);
    try {
      await admin.$executeRawUnsafe(sql);
    } catch (error) {
      throw new Error('The tests need the database. Start it with: npm run db:up', {
        cause: error,
      });
    } finally {
      await admin.$disconnect();
    }
  };
  const drop = () => run(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);

  await run(`CREATE DATABASE "${name}"`);
  try {
    const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
    execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url.href, DIRECT_URL: url.href },
      stdio: 'pipe',
    });
  } catch (error) {
    await drop();
    throw error;
  }

  project.provide('databaseUrl', url.href);
  return drop;
}
