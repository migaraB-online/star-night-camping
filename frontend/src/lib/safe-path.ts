/** Going back to these after signing in would only show the form again. */
const signInPages = /^\/(sign-in|register)(\/|$)/;

/** Where to go after signing in. Anything that could lead to another website is ignored. */
export function safePath(next: unknown, fallback = '/account'): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return fallback;
  const base = 'http://site.invalid';
  const url = URL.parse(next, base);
  if (!url || url.origin !== base || url.pathname.startsWith('//')) return fallback;
  if (signInPages.test(url.pathname)) return fallback;
  return url.pathname + url.search + url.hash;
}
