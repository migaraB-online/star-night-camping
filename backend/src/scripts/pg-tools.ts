import 'dotenv/config';
import { spawn, type StdioOptions } from 'node:child_process';

/** The newest one we use anywhere. A newer pg_dump can read older databases, not the other way. */
const IMAGE = 'postgres:17-alpine';

export const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

/** Shows which database it is, without the password. */
export const describe = (url: string) => {
  const { hostname, pathname } = new URL(url);
  return `${pathname.slice(1)} on ${hostname}`;
};

/** Runs a Postgres tool in Docker, so nobody has to install one. Use "$DB" for the address. */
export function runTool(command: string, url: string, stdio: StdioOptions) {
  const address = new URL(url);
  // Inside the container, "localhost" is the container itself.
  if (['localhost', '127.0.0.1'].includes(address.hostname)) {
    address.hostname = 'host.docker.internal';
  }
  const host = '--add-host=host.docker.internal:host-gateway';
  // Only the name of the variable, so the password is not in the list of running programs.
  const args = ['run', '--rm', '-i', host, '-e', 'DB', IMAGE, 'sh', '-c', command];
  const child = spawn('docker', args, { stdio, env: { ...process.env, DB: address.href } });
  const done = new Promise<void>((resolve, reject) => {
    child.on('error', () => reject(new Error('Docker is needed for this. Please start it.')));
    child.on('close', (code) =>
      code ? reject(new Error(`It did not work (code ${code}). See above.`)) : resolve(),
    );
  });
  return { child, done };
}

/** Runs one query and returns its answer as text. */
export async function query(sql: string, url: string): Promise<string> {
  const { child, done } = runTool('psql "$DB" -v ON_ERROR_STOP=1 -At', url, [
    'pipe',
    'pipe',
    'inherit',
  ]);
  let answer = '';
  child.stdout?.on('data', (data) => (answer += data));
  child.stdin?.on('error', () => {});
  child.stdin?.end(sql);
  await done;
  return answer.trim();
}

/** How many rows every table has, to compare a copy with the original. */
export const countRows = (url: string) =>
  query(
    `SELECT string_agg(format('SELECT %L || '': '' || count(*) FROM %I.%I', tablename, schemaname, tablename), ' UNION ALL ' ORDER BY tablename) || ' ORDER BY 1'
     FROM pg_tables WHERE schemaname = 'public' \\gexec`,
    url,
  );
