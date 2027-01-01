const HOUR = 60 * 60 * 1000;
const FIRST_DAY = 36 * HOUR;
const EXTRA_DAY = 24 * HOUR;

/** The first day is up to 36 hours: pick up in the morning, return by the next night. */
export function rentalDays(start: string, end: string): number {
  const extra = Date.parse(end) - Date.parse(start) - FIRST_DAY;
  return 1 + Math.max(Math.ceil(extra / EXTRA_DAY), 0);
}
