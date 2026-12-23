import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import type { Env } from '../config/env.js';
import type { Logger } from './logger.js';

export interface Email {
  to: string;
  subject: string;
  text: string;
  /** The designed version. Without it, people see the text. */
  html?: string;
}

/**
 * Sends one email now and throws when that fails. For most emails use `queueEmail` instead, which
 * keeps trying. This one is for emails with a secret link, because the queue is saved in the database.
 *
 * The same `key` within 24 hours never sends a second email.
 */
export type SendEmail = (email: Email, key?: string) => Promise<void>;

export class EmailError extends Error {
  constructor(
    message: string,
    /** False when the same email can never work, such as a wrong address. */
    readonly canRetry: boolean,
  ) {
    super(message);
  }
}

/** Shorter than the time the server gets to stop. */
const TIMEOUT = 8000;

/** Sends through Resend. Without a key, emails are only shown in the log during development. */
export function createMailer(
  env: Pick<Env, 'NODE_ENV' | 'RESEND_API_KEY' | 'EMAIL_FROM'>,
  logger: Logger,
  url = 'https://api.resend.com/emails',
): SendEmail {
  return async (email, key = randomUUID()) => {
    const { to, subject, text, html } = email;
    if (!env.RESEND_API_KEY) {
      // Not shown in production: it can hold a link that opens someone's account.
      if (env.NODE_ENV === 'production') throw new EmailError('RESEND_API_KEY is not set', true);
      logger.info(`Email to ${to}: ${subject}. ${text.replace(/\s+/g, ' ')}`);
      return;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, text, html }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok) throw await toError(res);
    await res.body?.cancel();
  };
}

async function toError(res: Response): Promise<EmailError> {
  const { name = '', message = '' } = (await res.json().catch(() => ({}))) as {
    name?: string;
    message?: string;
  };
  // The rest can work later: a full quota, a wrong key, a domain that is not ready or an outage.
  const neverWorks =
    [400, 404, 405, 422].includes(res.status) || name === 'invalid_idempotent_request';
  // The message ends up in the log, where addresses do not belong.
  const reason = message.replace(/\S+@\S+/g, '(address)');
  return new EmailError(`${res.status} ${name}: ${reason}`, !neverWorks);
}

/** Tries again after a short wait, so a small hiccup does not cost someone their link. */
export const withRetries =
  (send: SendEmail, waits = [1000, 4000]): SendEmail =>
  async (email, key = randomUUID()) => {
    for (const ms of waits) {
      try {
        return await send(email, key);
      } catch (error) {
        if (error instanceof EmailError && !error.canRetry) throw error;
        await wait(ms);
      }
    }
    return send(email, key);
  };
