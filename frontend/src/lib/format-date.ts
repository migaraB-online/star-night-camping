const formatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: 'Asia/Colombo',
});

/** The day in Sri Lanka, wherever the visitor is: 22 Dec 2026 */
export const formatDate = (iso: string) => formatter.format(new Date(iso));
