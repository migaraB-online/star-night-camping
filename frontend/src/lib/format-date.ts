const timeZone = 'Asia/Colombo';
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone });
const dateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone,
});

/** The day in Sri Lanka, wherever the visitor is: 22 Dec 2026 */
export const formatDate = (iso: string) => date.format(new Date(iso));

/** The same with the time: 22 Dec 2026, 14:05 */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

const yearAndMonth = new Intl.DateTimeFormat('en', { year: 'numeric', month: 'numeric', timeZone });

/** The year and month it is now in Sri Lanka. Months start at 1. */
export function thisMonth(): { year: number; month: number } {
  const parts = yearAndMonth.formatToParts(new Date());
  const read = (type: 'year' | 'month') => Number(parts.find((part) => part.type === type)?.value);
  return { year: read('year'), month: read('month') };
}

/** Today in Sri Lanka, written like the value of a date field: 2027-01-31 */
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
