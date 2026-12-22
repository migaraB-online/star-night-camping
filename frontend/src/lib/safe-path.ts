/** Where to go after signing in. Anything that could lead to another website is ignored. */
export function safePath(next: unknown, fallback = '/account'): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return fallback;
  const base = 'http://site.invalid';
  const url = URL.parse(next, base);
  if (!url || url.origin !== base || url.pathname.startsWith('//')) return fallback;
  return url.pathname + url.search + url.hash;
}
