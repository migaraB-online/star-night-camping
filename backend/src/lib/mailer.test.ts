import { pino } from 'pino';
import { expect, it } from 'vitest';
import { createMailer } from './mailer.js';

const email = { to: 'person@example.com', subject: 'Hello', text: 'Open\n\nhttp://x/#secret\n' };
const logFor = async (NODE_ENV: 'development' | 'production') => {
  const lines: string[] = [];
  const logger = pino({ level: 'info' }, { write: (line: string) => lines.push(line) });
  await createMailer({ NODE_ENV }, logger)(email);
  return lines.join('');
};

it('shows the email in the log during development', async () => {
  expect(await logFor('development')).toContain('Open http://x/#secret');
});

it('never logs the address or the link in production', async () => {
  const log = await logFor('production');
  expect(log).toContain('Email not sent');
  expect(log).not.toMatch(/secret|person@/);
});
