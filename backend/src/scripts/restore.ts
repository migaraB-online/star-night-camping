import { existsSync, openSync } from 'node:fs';
import { resolve } from 'node:path';
import { countRows, describe, fail, query, runTool } from './pg-tools.js';

// Puts a backup in an empty database: npm run db:restore -- backups/<file>.dump
// Set RESTORE_URL in backend/.env. It never writes over a database that is in use.
const url = process.env.RESTORE_URL || fail('Set RESTORE_URL in backend/.env');
// npm starts this in backend/, but people type the path from where they are.
const file = resolve(process.env.INIT_CWD ?? '.', process.argv[2] ?? fail('Give the backup file'));
if (!existsSync(file)) fail(`There is no file ${file}`);

try {
  const tables = await query(`SELECT count(*) FROM pg_tables WHERE schemaname = 'public'`, url);
  if (tables !== '0') fail(`${describe(url)} is not empty. Make a new database for this.`);

  console.log(`Restoring into ${describe(url)}`);
  // One transaction: it is all there, or nothing is.
  const command = 'pg_restore --dbname="$DB" --no-owner --no-acl --single-transaction';
  await runTool(command, url, [openSync(file, 'r'), 'inherit', 'inherit']).done;
  console.log(
    `${await countRows(url)}\n\nDone. Compare these numbers with the ones of the backup.`,
  );
} catch (error) {
  fail(String(error));
}
