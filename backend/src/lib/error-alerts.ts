import type { SendEmail } from './mailer.js';

const SECOND = 1000;
/** A short wait first, so errors that come together are in one email. */
const GATHER = 10 * SECOND;
const PAUSE = 60 * 60 * SECOND;

interface Options {
  /** Who gets the alerts */
  to: string;
  sendEmail: SendEmail;
  /** Do not log this as an error, or a broken email service would report itself forever. */
  onFailure: (error: unknown) => void;
}

/**
 * Emails us when something fails, at most once an hour. It only says what kind of problem it was
 * and how often it happened. The details can hold customer data, so those stay in the server log.
 */
export function createErrorAlerts({ to, sendEmail, onFailure }: Options) {
  let problems = new Map<string, number>();
  let timer: NodeJS.Timeout | undefined;
  let nextAt = 0;
  let sending = Promise.resolve();

  const send = () => {
    clearTimeout(timer);
    timer = undefined;
    if (!problems.size) return;
    const list = [...problems].map(([problem, count]) => `${count}x ${problem}`).join('\n');
    problems = new Map();
    nextAt = Date.now() + PAUSE;
    sending = sendEmail({
      to,
      subject: 'Problem on Star Night Camping',
      text: `Something went wrong on the server:\n\n${list}\n\nOpen the logs of the api service on Railway to see the details. If it happens again, the next email comes in an hour.`,
    }).catch(onFailure);
  };

  return {
    report(problem: string) {
      problems.set(problem, (problems.get(problem) ?? 0) + 1);
      timer ??= setTimeout(send, Math.max(GATHER, nextAt - Date.now()));
    },
    /** Sends what is still waiting. Call it before the server stops. */
    async stop() {
      send();
      await sending;
    },
  };
}
