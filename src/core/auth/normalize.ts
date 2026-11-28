import type { Me, Workspace } from './types';

/**
 * hostnsoft-api's /auth/me returns the person with a `c_companies` array of
 * { id, name }. The web panel's server reshapes that into `companies` with
 * companyId and companyName (hostnsoft app/lib/api.ts: normalizeMeResponse).
 * The app calls the API directly, so it does the same here.
 */
export function normalizeMe(data: unknown): Me | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as Record<string, unknown>;
  if (raw.id == null || raw.id === '') return null;

  const rawCompanies = Array.isArray(raw.c_companies) ? raw.c_companies : [];
  const companies: Workspace[] = [];
  for (const c of rawCompanies) {
    if (!c || typeof c !== 'object') continue;
    const company = c as Record<string, unknown>;
    if (company.id == null) continue;
    companies.push({ companyId: String(company.id), companyName: String(company.name ?? '') });
  }

  return {
    id: String(raw.id),
    email: typeof raw.email === 'string' ? raw.email : '',
    name: typeof raw.name === 'string' && raw.name ? raw.name : null,
    avatarUrl: typeof raw.avatarUrl === 'string' && raw.avatarUrl ? raw.avatarUrl : null,
    companies,
  };
}

/**
 * Which workspace to open: the one already open if the person is still in it,
 * else the one remembered from last time, else their first. The same order as
 * the web panel (hostnsoft app/lib/session.tsx).
 */
export function pickWorkspace(
  companies: Workspace[],
  current: string | null,
  remembered: string | null,
): string | null {
  const ids = companies.map((c) => c.companyId);
  if (current && ids.includes(current)) return current;
  if (remembered && ids.includes(remembered)) return remembered;
  return ids[0] ?? null;
}
