import type { Language } from '@star-night/shared';

export const languageCookie = 'language';

/** Remembers the choice for a year. A cookie, so the server can send the page in that language. */
export function saveLanguage(language: Language) {
  document.cookie = `${languageCookie}=${language}; path=/; max-age=${365 * 24 * 60 * 60}; samesite=lax`;
}
