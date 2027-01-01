import { mkdirSync, openSync, renameSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { countRows, describe, fail, runTool } from './pg-tools.js';

// Saves the whole database in one file: npm run db:backup
// Set BACKUP_URL in backend/.env for another database than your own.
const url =
  process.env.BACKUP_URL ||
  process.env.DIRECT_URL ||
  process.env.DATABASE_URL ||
  fail('Set BACKUP_URL in backend/.env');

const folder = resolve(import.meta.dirname, '../../../backups');
const file = join(folder, `${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.dump`);
const unfinished = `${file}.part`;
mkdirSync(folder, { recursive: true });

console.log(`Saving ${describe(url)}`);
try {
  const out = openSync(unfinished, 'w', 0o600);
  await runTool('pg_dump "$DB" --format=custom --no-owner --no-acl', url, [
    'ignore',
    out,
    'inherit',
  ]).done;
  // Only a complete backup gets the real name.
  renameSync(unfinished, file);
} catch (error) {
  rmSync(unfinished, { force: true });
  fail(String(error));
}
console.log(
  `${await countRows(url)}\n\nSaved ${Math.ceil(statSync(file).size / 1024)} KB in ${file}`,
);
