import type { Env } from '../config/env.js';
import type { Logger } from './logger.js';

export interface Email {
  to: string;
  subject: string;
  text: string;
}

/** Sends one email. Call it after the transaction, and never let a failed email undo the work. */
export type SendEmail = (email: Email) => Promise<void>;

/**
 * Real sending comes when the project has a domain. Until then the email is shown in the log,
 * but not in production: it can hold a link that opens someone's account.
 */
export const createMailer =
  (env: Pick<Env, 'NODE_ENV'>, logger: Logger): SendEmail =>
  async ({ to, subject, text }) => {
    if (env.NODE_ENV === 'production') {
      logger.error({ subject }, 'Email not sent: no email service is set up');
      return;
    }
    logger.info(`Email to ${to}: ${subject}. ${text.replace(/\s+/g, ' ')}`);
  };
