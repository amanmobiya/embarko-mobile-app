import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { create } from 'zustand';

import { deploymentsApi, membersApi, previewsApi } from '@/core/api/endpoints';
import { HnsError } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { keys } from '@/core/query/keys';
import { queryClient, STALE } from '@/core/query/queryClient';
import type { CodeLink } from '@/shared/deployPrompt';
import type { Preview, Project } from '@/shared/types';

export { previewState } from './previewState';

/**
 * Previews: a change being tried at its own address beside live (after the
 * web panel's previews.tsx). Made by a member's AI; put live by someone who
 * can edit the app.
 */

/** A preview with the person who made it, as the screen shows them. */
export type PreviewRow = Preview & {
  who: { name: string | null; email: string | null; avatarUrl: string | null } | null;
  whoName: string | null;
  mine: boolean;
};

/** The app's previews, newest first, named by the workspace's member list. */
export function usePreviews(project: Project | null) {
  const companyId = useSession((s) => s.activeCompanyId);
  const projectId = project?.id ?? 'none';
  const list = useQuery({
    queryKey: keys.previews(companyId ?? 'none', projectId),
    queryFn: () => previewsApi.list(companyId as string, projectId),
    enabled: !!companyId && !!project,
    staleTime: STALE.list,
    // A preview being built changes by itself: look again every 8s while one is.
    refetchInterval: (q) => (q.state.data?.some((p) => p.status === 'deploying') ? 8_000 : false),
  });
  // Names come from the members list, asked for only when there is a preview to name.
  const members = useQuery({
    queryKey: keys.members(companyId ?? 'none'),
    queryFn: () => membersApi.list(companyId as string),
    enabled: !!companyId && (list.data?.length ?? 0) > 0,
    staleTime: STALE.list,
  });

  return useMemo<PreviewRow[] | null>(() => {
    if (!list.data) return null;
    const byId = new Map((members.data?.members ?? []).map((m) => [m.userId, m]));
    return list.data.map((p) => {
      const m = byId.get(p.createdBy);
      return {
        ...p,
        who: m ? { name: m.name, email: m.email, avatarUrl: m.avatarUrl ?? null } : null,
        whoName: m ? (m.isYou ? 'You' : (m.name?.split(' ')[0] ?? m.email)) : null,
        mine: !!m?.isYou,
      };
    });
  }, [list.data, members.data]);
}

/** Read the previews again after a change here. */
export function forgetPreviews(companyId: string | null, projectId: string) {
  if (!companyId) return;
  void queryClient.invalidateQueries({ queryKey: keys.previews(companyId, projectId) });
}

/** Which preview each app is showing on its App tab; none is live. */
interface PreviewPick {
  picked: Record<string, string | undefined>;
  pick: (projectId: string, previewId: string | null) => void;
}
export const usePreviewPick = create<PreviewPick>((set) => ({
  picked: {},
  pick: (projectId, previewId) =>
    set((s) => ({ picked: { ...s.picked, [projectId]: previewId ?? undefined } })),
}));

/** The preview this app is showing, or null for live. */
export function useShownPreview(project: Project | null): PreviewRow | null {
  const rows = usePreviews(project);
  const id = usePreviewPick((s) => (project ? s.picked[project.id] : undefined));
  if (!id || !rows) return null;
  return rows.find((r) => r.id === id) ?? null;
}

/** A fresh 10-minute link to live's code, for a prompt that changes the app. */
export async function freshCodeLink(
  companyId: string | null,
  projectId: string,
): Promise<CodeLink> {
  if (!companyId) return { missing: 'unavailable' };
  try {
    return { url: (await deploymentsApi.source(companyId, projectId)).url };
  } catch (e) {
    if (e instanceof HnsError && e.code === 'source_not_kept') return { missing: 'not_kept' };
    if (e instanceof HnsError && e.status === 403) return { missing: 'not_allowed' };
    return { missing: 'unavailable' };
  }
}
