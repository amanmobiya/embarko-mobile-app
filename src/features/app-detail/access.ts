import type { AppAccessList, Project } from '@/shared/types';

/**
 * Who can open the app, in one word or a count. Ported from the web panel:
 * hostnsoft app/components/console/SharePanel.tsx (accessSummary) and
 * AppScreen.tsx (WhoCanOpen).
 *
 * A public app is "Public" whatever the list says: the list is who has the
 * app, not who can open it, once anyone with the link can.
 */
function isEveryone(list: AppAccessList): boolean {
  return list.complete && list.canAdd.length === 0;
}

export function accessSummary(
  project: Pick<Project, 'isLocked'>,
  list: AppAccessList | null,
): string | null {
  if (!project.isLocked) return 'Public';
  if (!list) return null;
  if (isEveryone(list)) return 'Everyone';
  return `${list.people.length} ${list.people.length === 1 ? 'member' : 'members'}`;
}

/** The mark beside it: a globe, a building or people. Never a padlock. */
export type AccessMark = 'public' | 'workspace' | 'people';

export function whoCanOpen(
  project: Pick<Project, 'isLocked'>,
  list: AppAccessList | null,
  workspace: string,
): { word: string; long: string; mark: AccessMark } {
  const summary = accessSummary(project, list);
  const everyone = summary === 'Everyone';
  if (!project.isLocked) return { word: 'Public', long: 'Anyone with the link', mark: 'public' };
  if (everyone) return { word: workspace, long: `Everyone at ${workspace}`, mark: 'workspace' };
  // Private but the list not in yet: say Private, not a guess at which kind.
  if (!summary) return { word: 'Private', long: 'Private', mark: 'workspace' };
  return { word: summary, long: summary, mark: 'people' };
}

export type OpenMode = 'link' | 'everyone' | 'picked';

/**
 * The answer to show. Null while a private app's list hasn't arrived:
 * "Everyone" and "Only members I pick" are the same lock, told apart only by
 * the list, so either one before it arrives would be a guess.
 */
export function openModeOf(
  project: Pick<Project, 'isLocked'>,
  list: AppAccessList | null,
  picking: boolean,
): OpenMode | null {
  if (!project.isLocked) return 'link';
  if (picking) return 'picked';
  if (!list) return null;
  return list.complete && list.canAdd.length === 0 ? 'everyone' : 'picked';
}
