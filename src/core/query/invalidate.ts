import { keys } from './keys';
import { queryClient } from './queryClient';

/**
 * After a change, ask again for what it touched (build guide, Module 2
 * step 8). A feature's mutation calls one of these in onSettled.
 */
export const invalidate = {
  /** Everything in the workspace. For a change with wide effects. */
  workspace: (companyId: string) =>
    queryClient.invalidateQueries({ queryKey: keys.workspace(companyId) }),
  /** One app and everything under it, plus the list it appears in. */
  project: (companyId: string, projectId: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.project(companyId, projectId) }),
      queryClient.invalidateQueries({ queryKey: keys.projects(companyId) }),
    ]),
  projects: (companyId: string) =>
    queryClient.invalidateQueries({ queryKey: keys.projects(companyId) }),
  members: (companyId: string) =>
    queryClient.invalidateQueries({ queryKey: keys.members(companyId) }),
};
