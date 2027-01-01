import type { Language } from '@star-night/shared';

const timeZone = 'Asia/Colombo';
const formatters = (locale: string, dateStyle: 'medium' | 'short' = 'medium') => ({
  date: new Intl.DateTimeFormat(locale, { dateStyle, timeZone }),
  dateTime: new Intl.DateTimeFormat(locale, { dateStyle, timeStyle: 'short', timeZone }),
});
const byLanguage: Record<Language, ReturnType<typeof formatters>> = {
  en: formatters('en-GB'),
  // Only numbers, because browsers write the old month names in Sinhala. Swedish has this order.
  si: formatters('sv-SE', 'short'),
};

/** The day in Sri Lanka, wherever the visitor is: 22 Dec 2026, or 2026-12-22 in Sinhala */
export const formatDate = (iso: string, language: Language = 'en') =>
  byLanguage[language].date.format(new Date(iso));

/** The same with the time: 22 Dec 2026, 14:05, or 2026-12-22 14:05 in Sinhala */
export const formatDateTime = (iso: string, language: Language = 'en') =>
  byLanguage[language].dateTime.format(new Date(iso));
