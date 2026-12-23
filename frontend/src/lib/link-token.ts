/** The secret from an email link. It is after the "#", so it never reaches a server log. */
export const linkToken = () => window.location.hash.slice(1);
