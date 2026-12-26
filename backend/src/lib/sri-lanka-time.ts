// Sri Lanka is 5 hours 30 minutes ahead of UTC all year
const OFFSET = 5.5 * 60 * 60_000;

/** Midnight in Sri Lanka at the start of the day or month that `now` is in. */
export function startOf(period: 'day' | 'month', now: Date): Date {
  const local = new Date(now.getTime() + OFFSET);
  const day = period === 'day' ? local.getUTCDate() : 1;
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), day) - OFFSET);
}
