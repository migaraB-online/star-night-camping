// Sri Lanka is 5 hours 30 minutes ahead of UTC all year
const OFFSET = 5.5 * 60 * 60_000;

/** The date in Sri Lanka at this moment. Months start at 1. */
export function sriLankaDate(at: Date) {
  const local = new Date(at.getTime() + OFFSET);
  return {
    year: local.getUTCFullYear(),
    month: local.getUTCMonth() + 1,
    day: local.getUTCDate(),
  };
}

/** Midnight in Sri Lanka at the start of a day. Month 13 is January of the next year. */
export const sriLankaMidnight = (year: number, month: number, day = 1) =>
  new Date(Date.UTC(year, month - 1, day) - OFFSET);
