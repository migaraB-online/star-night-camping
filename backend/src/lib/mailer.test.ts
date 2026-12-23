import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pino } from 'pino';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMailer, EmailError, withRetries } from './mailer.js';

const email = { to: 'person@example.com', subject: 'Hello', text: 'Open\n\nhttp://x/#secret\n' };

describe('without a key', () => {
  const logFor = async (NODE_ENV: 'development' | 'production') => {
    const lines: string[] = [];
    const logger = pino({ level: 'info' }, { write: (line: string) => lines.push(line) });
    const error = await createMailer({ NODE_ENV }, logger)(email).catch((error: unknown) => error);
    return { log: lines.join(''), error };
  };

  it('shows the email in the log during development', async () => {
    const { log, error } = await logFor('development');
    expect(log).toContain('Open http://x/#secret');
    expect(error).toBeUndefined();
  });

  it('fails in production, without the address or the link', async () => {
    const { log, error } = await logFor('production');
    expect(String(error)).toContain('RESEND_API_KEY is not set');
    expect(log + String(error)).not.toMatch(/secret|person@/);
  });
});

describe('through Resend', () => {
  let answer = { status: 200, body: '{"id":"1"}' };
  let received: { headers: Record<string, unknown>; body: unknown }[] = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    received.push({ headers: req.headers, body: JSON.parse(body) });
    res.writeHead(answer.status).end(answer.body);
  });
  let url = '';
  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/emails`;
  });
  beforeEach(() => {
    received = [];
    answer = { status: 200, body: '{"id":"1"}' };
  });
  afterAll(() => server.close());

  const EMAIL_FROM = 'Star Night Camping <hello@example.com>';
  const send = (key?: string) =>
    createMailer(
      { NODE_ENV: 'production', RESEND_API_KEY: 'test-key', EMAIL_FROM },
      pino({ level: 'silent' }),
      url,
    )({ ...email, html: '<p>Hi</p>' }, key);

  it('sends the email with our address, the key and a way to stop doubles', async () => {
    await send('email-1');
    expect(received).toMatchObject([
      {
        headers: { authorization: 'Bearer test-key', 'idempotency-key': 'email-1' },
        body: { from: EMAIL_FROM, ...email, html: '<p>Hi</p>' },
      },
    ]);
  });

  it.each([
    [422, 'invalid_parameter', false],
    [400, 'validation_error', false],
    [409, 'invalid_idempotent_request', false],
    [409, 'concurrent_idempotent_requests', true],
    [401, 'validation_error', true],
    [403, 'validation_error', true],
    [429, 'daily_quota_exceeded', true],
    [500, 'application_error', true],
  ])('knows if trying again can help: %i %s', async (status, name, canRetry) => {
    answer = { status, body: JSON.stringify({ name, message: 'Not for (person@example.com).' }) };
    const error = await send().catch((error: unknown) => error);
    expect(error).toBeInstanceOf(EmailError);
    expect(error).toMatchObject({ canRetry });
    expect(String(error)).toContain(`${status} ${name}`);
    expect(String(error)).not.toContain('person@');
  });

  it('can try again when the answer is not from Resend', async () => {
    answer = { status: 502, body: '<html>Bad gateway</html>' };
    await expect(send()).rejects.toMatchObject({ canRetry: true });
  });
});

describe('withRetries', () => {
  it('tries again with the same key, so nobody gets two', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
    await withRetries(send, [1, 1])(email);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0]?.[1]).toBeTruthy();
    expect(send.mock.calls[0]?.[1]).toBe(send.mock.calls[1]?.[1]);
  });

  it('stops after the last try', async () => {
    const send = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(withRetries(send, [1, 1])(email)).rejects.toThrow('offline');
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('does not repeat an email that can never work', async () => {
    const send = vi.fn().mockRejectedValue(new EmailError('wrong address', false));
    await expect(withRetries(send, [1, 1])(email)).rejects.toThrow('wrong address');
    expect(send).toHaveBeenCalledTimes(1);
  });
});
