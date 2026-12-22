import { API_PREFIX } from '@star-night/shared';
import type { CookieOptions, Response } from 'express';
import { ACCESS_LIFETIME, type SessionTokens } from './sessions.js';

export const ACCESS_COOKIE = 'snc_access';
export const REFRESH_COOKIE = 'snc_refresh';

/** Page scripts cannot read these. `secure` is off only for http://localhost. */
export const sessionCookies = (secure: boolean) => {
  const options: CookieOptions = { httpOnly: true, secure, sameSite: 'lax', path: API_PREFIX };
  return {
    set(res: Response, { access, refresh, expiresAt }: SessionTokens) {
      res.cookie(ACCESS_COOKIE, access, { ...options, maxAge: ACCESS_LIFETIME });
      res.cookie(REFRESH_COOKIE, refresh, { ...options, expires: expiresAt });
    },
    clear(res: Response) {
      res.clearCookie(ACCESS_COOKIE, options);
      res.clearCookie(REFRESH_COOKIE, options);
    },
  };
};
