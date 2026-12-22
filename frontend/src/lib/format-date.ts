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
