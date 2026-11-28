/**
 * Accept what people actually paste (a full URL, a trailing slash, stray
 * capitals) and hand the API the bare hostname. Returns "" when there is
 * nothing domain-shaped. Ported from the web panel's Domain page.
 */
export function normalizeDomain(raw: string): string {
  const host = raw
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/\.$/, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : '';
}

/** A secret's name: letters, digits and underscores, not starting with a digit (the web's rule). */
export const SECRET_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** What they probably meant: the usual cause is a dash or a dot, or a leading digit. */
export function suggestSecretName(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9_]/g, '_');
  return /^[0-9]/.test(cleaned) ? `_${cleaned}` : cleaned;
}
