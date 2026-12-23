import { type NextRequest, NextResponse } from 'next/server';

/**
 * Passes API requests on, so the website and the API share one address. Without a domain the
 * browser would treat them as two websites and not send the login cookie.
 * Only runs where API_INTERNAL_URL is set. Read on each request, so a change needs no new build.
 */
export function proxy(request: NextRequest) {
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

export const config = { matcher: '/api/:path*' };
