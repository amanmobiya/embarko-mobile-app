/**
 * The Members screen's words and small rules, in one place. Ported from the
 * web panel: hostnsoft app/lib/permissions.tsx and
 * app/components/console/TeamRoles.tsx. Change them there first.
 */
import type {
  AccessLevel,
  AppAccess,
  AppGrant,
  InviteLinkRule,
  Member,
  WorkspaceRole,
} from '@/shared/types';

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
  billing: 'Billing',
};

/** One line under the role picker when inviting. */
export const ROLE_HINTS: Record<WorkspaceRole, string> = {
  owner: 'Full control: people, billing, and handing over the workspace.',
  admin: 'Manages people, settings and every app. Can’t change Owners.',
  member: 'Finds and uses the team’s apps. You choose how much below.',
  billing: 'Plan, invoices and usage only.',
};

export const ACCESS_LABELS: Record<AppAccess, string> = {
  use: 'Can use all apps',
  edit: 'Can contribute to all apps',
  full: 'Can edit all apps',
  chosen: 'Only some apps…',
};

export const LEVEL_LABELS: Record<AccessLevel, string> = {
  use: 'Can use',
  edit: 'Can contribute',
  full: 'Can edit',
};

export const LEVELS: AccessLevel[] = ['use', 'edit', 'full'];

/** What a Member gets unless someone chooses otherwise. */
export const DEFAULT_LEVEL: AccessLevel = 'use';

export const OWNER_ONLY = 'Only an Owner can change Owners and Admins.';
const OWNERISH = new Set<WorkspaceRole>(['owner', 'admin']);
export const isOwnerish = (role: WorkspaceRole) => OWNERISH.has(role);

export const RULE_LABELS: Record<InviteLinkRule, string> = {
  anyone: 'Anyone with the link',
  domain: 'Only allowed work emails',
  invite_only: 'Only invited emails',
};
export const RULE_HINTS: Record<InviteLinkRule, string> = {
  anyone: 'Anyone who signs in joins. No approval needed.',
  domain: 'People with an allowed work email join. Others can ask, and you decide.',
  invite_only: 'Only people you invited by email can join.',
};

export const displayName = (p: { name: string | null; email: string | null }) =>
  p.name || p.email || 'Someone';
// A person is a face and a first name.
export const firstName = (p: { name: string | null; email: string | null }) =>
  p.name?.trim().split(/\s+/)[0] || p.email || 'Someone';

/**
 * "Can use all apps", or for chosen apps "Can contribute · only 2 apps" (the
 * level only when every app shares it). Apps someone added are theirs in full
 * whatever this says, so they aren't counted.
 */
export function accessSummary(
  access: AppAccess | null,
  apps: AppGrant[],
  created: ReadonlySet<string> = new Set(),
): string {
  if (!access || access !== 'chosen') return ACCESS_LABELS[access ?? DEFAULT_LEVEL];
  const given = apps.filter((a) => !created.has(a.projectId));
  if (given.length === 0) return created.size ? 'Only apps they added' : 'No apps yet';
  const levels = new Set(given.map((a) => a.level));
  const lead = levels.size === 1 ? `${LEVEL_LABELS[given[0].level]} · ` : '';
  return `${lead}only ${given.length} ${given.length === 1 ? 'app' : 'apps'}`;
}

/** The one choice on a person: Admin, an access to every app, only some apps, or Billing. */
export type MenuValue = 'admin' | AppAccess | 'billing';

export const MENU_LABELS: Record<MenuValue, string> = {
  admin: 'Admin',
  full: ACCESS_LABELS.full,
  edit: ACCESS_LABELS.edit,
  use: ACCESS_LABELS.use,
  chosen: ACCESS_LABELS.chosen,
  billing: 'Billing only',
};
export const MENU_OPTIONS: MenuValue[] = ['admin', 'full', 'edit', 'use', 'chosen', 'billing'];

export function menuValue(m: Pick<Member, 'role' | 'access'>): MenuValue {
  if (m.role === 'admin' || m.role === 'billing') return m.role;
  return m.access ?? DEFAULT_LEVEL;
}

/** What a row says about someone. */
export function rowLabel(m: Member, created: ReadonlySet<string>): string {
  if (m.role === 'member') return accessSummary(m.access, m.apps, created);
  return m.role === 'billing' ? 'Billing only' : ROLE_LABELS[m.role];
}

/** Why this person's row can't be changed by me, or null when it can. */
export function lockReason(m: Member, iAmOwner: boolean): string | null {
  if (m.isYou) return 'You can’t change your own role or remove yourself.';
  if (isOwnerish(m.role) && !iAmOwner) return OWNER_ONLY;
  return null;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Emails as people paste them: commas, spaces, new lines, angle brackets. No repeats. */
export function parseEmails(raw: string): string[] {
  const seen = new Set<string>();
  for (const part of raw.split(/[\s,;]+/)) {
    const e = part.trim().replace(/^<|>$/g, '').toLowerCase();
    if (e) seen.add(e);
  }
  return [...seen];
}

/** The text "Copy invitation" puts on the clipboard. */
export function inviteMessage(workspace: string, email: string, role: WorkspaceRole): string {
  const signIn = `Sign in with ${email} at https://embarko.ai/app`;
  if (role === 'billing') {
    return `You're invited to ${workspace} on Embarko, where we put everything we make with AI. ${signIn}`;
  }
  return `You're invited to ${workspace} on Embarko. It's where we put everything we make with AI: a page, a report, a deck or a full app. Made something? Put it there and send the link, not the file. You can keep it to our team. ${signIn}`;
}

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
