import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createErrorAlerts } from './error-alerts.js';
import { createLogger } from './logger.js';
import type { Email } from './mailer.js';

let sent: Email[] = [];
const onFailure = vi.fn();
const make = (sendEmail = async (email: Email) => void sent.push(email)) =>
  createErrorAlerts({ to: 'team@example.com', sendEmail, onFailure });

beforeEach(() => {
  vi.useFakeTimers();
  sent = [];
  onFailure.mockClear();
});
afterEach(() => vi.useRealTimers());

describe('error alerts', () => {
  it('puts errors that come together in one email', async () => {
    const alerts = make();
    alerts.report('Request failed');
    alerts.report('Request failed');
    alerts.report('Database check failed');
    expect(sent).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.text).toContain('2x Request failed\n1x Database check failed');
  });

  it('sends at most one email an hour, and forgets nothing', async () => {
    const alerts = make();
    alerts.report('First');
    await vi.advanceTimersByTimeAsync(10_000);
    alerts.report('Second');
    alerts.report('Second');
    await vi.advanceTimersByTimeAsync(59 * 60_000);
    expect(sent).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sent).toHaveLength(2);
    expect(sent[1]?.text).toContain('2x Second');
    expect(sent[1]?.text).not.toContain('First');
  });

  it('sends what is waiting when the server stops', async () => {
    const alerts = make();
    alerts.report('Last words');
    await alerts.stop();
    expect(sent).toHaveLength(1);
    await alerts.stop();
    expect(sent).toHaveLength(1);
  });

  it('does not break when the email fails', async () => {
    const alerts = make(() => Promise.reject(new Error('No emails today')));
    alerts.report('Request failed');
    await alerts.stop();
    expect(onFailure).toHaveBeenCalledOnce();
  });
});

describe('the logger', () => {
  it('passes on errors without their details', () => {
    const messages: string[] = [];
    const logger = createLogger('error', (message) => messages.push(message));
    logger.warn('Only a warning');
    logger.error({ err: new Error('nimal@example.com is taken') }, 'Request failed');
    logger.child({ req: 1 }).fatal('Could not start');
    logger.error({ err: new Error('secret') });
    expect(messages).toEqual(['Request failed', 'Could not start', 'Unknown error']);
  });
});
