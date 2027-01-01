import { type NextRequest, NextResponse } from 'next/server';

/**
 * Runs before every page and API request. Pages get the rules for scripts, and API requests are
 * passed on to the API.
 */
export function proxy(request: NextRequest) {
  return request.nextUrl.pathname.startsWith('/api/') ? passToApi(request) : limitScripts(request);
}

/**
 * Passes API requests on, so the website and the API share one address. Without a domain the
 * browser would treat them as two websites and not send the login cookie.
 * Only works where API_INTERNAL_URL is set. Read on each request, so a change needs no new build.
 */
function passToApi(request: NextRequest) {
  const apiUrl = process.env.API_INTERNAL_URL;
  if (!apiUrl) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const headers = new Headers(request.headers);
  // The host puts the visitor's address here and replaces anything the visitor sent. The API counts
  // sign-in attempts per address, so without this one person could lock everyone out.
  const visitor = headers.get('x-real-ip');
  if (visitor) headers.set('x-forwarded-for', visitor);
  return NextResponse.rewrite(new URL(`${pathname}${search}`, apiUrl), { request: { headers } });
}

/**
 * The browser only runs scripts that carry the secret of this one page view. So if someone ever
 * gets their own script into a page, for example through a name or a review, it does nothing.
 */
function limitScripts(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  // React needs eval for its error messages while we develop.
  const development = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
  const policy = [
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development}`,
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join('; ');

  const headers = new Headers(request.headers);
  // Next.js reads the secret from the policy for its own scripts. The layout uses x-nonce.
  headers.set('Content-Security-Policy', policy);
  headers.set('x-nonce', nonce);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

export const config = { matcher: '/((?!_next/static|_next/image|favicon.ico).*)' };
