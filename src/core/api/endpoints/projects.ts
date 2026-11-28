// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type {
  Project,
  ProjectDetail,
  ProjectMoveResult,
  SlugChangeAccepted,
  SlugChangeStatus,
} from '@/shared/types';

export const projectsApi = {
  // POST /companies/:companyId/projects — create (409 if the derived slug is
  // taken platform-wide).
  create: (companyId: string, name: string) =>
    api<Project>(`/companies/${companyId}/projects`, { method: 'POST', body: { name } }),

  // POST …/projects/:projectId/opened — a member clicked Open on this app.
  // The API keeps one row per member per app per day, so the Embarko team
  // can see whether apps get used by people other than whoever added them.
  // Fire and forget: opening the app must never wait on this or fail with it.
  opened: (companyId: string | null, projectId: string) => {
    if (!companyId) return;
    api<null>(`/companies/${companyId}/projects/${projectId}/opened`, { method: 'POST' }).catch(
      () => {},
    );
  },

  // GET /companies/:companyId/projects — all projects in the company.
  list: (companyId: string) => api<Project[]>(`/companies/${companyId}/projects`),

  // GET /companies/:companyId/projects?trash=1 — the apps in the Trash only,
  // newest first, with purgeAt and trashedByName (hostnsoft-api
  // docs/trash.md). Ask only when canTrash says the API has it: an older
  // API ignores the parameter and returns every app.
  listTrash: (companyId: string) => api<Project[]>(`/companies/${companyId}/projects?trash=1`),

  // POST …/projects/:projectId/trash (app.delete) — answers at once; the
  // app is stopped ~15 s later, so an Undo before then changes nothing live.
  trash: (companyId: string, projectId: string) =>
    api<Project>(`/companies/${companyId}/projects/${projectId}/trash`, { method: 'POST' }),

  // POST …/projects/:projectId/restore (app.deploy) — after the stop it waits
  // for the app to start (a slow write in hnsForward). 410 trash_expired.
  restore: (companyId: string, projectId: string) =>
    api<Project & { started?: boolean }>(`/companies/${companyId}/projects/${projectId}/restore`, {
      method: 'POST',
    }),

  // GET /companies/:companyId/projects/:projectId — detail with health.
  get: (companyId: string, projectId: string) =>
    api<ProjectDetail>(`/companies/${companyId}/projects/${projectId}`),

  // PATCH /companies/:companyId/projects/:projectId — rename display name
  // only. Slug/URL never change.
  rename: (companyId: string, projectId: string, name: string) =>
    api<Project>(`/companies/${companyId}/projects/${projectId}`, {
      method: 'PATCH',
      body: { name },
    }),

  // PATCH .../collaboration — "Working together" in Settings (Can edit). Send
  // only the setting being changed; answers the whole app.
  setCollaboration: (
    companyId: string,
    projectId: string,
    settings: Partial<
      Pick<Project, 'previewsEnabled' | 'previewDataCopy' | 'sourceDownloadEnabled'>
    >,
  ) =>
    api<Project>(`/companies/${companyId}/projects/${projectId}/collaboration`, {
      method: 'PATCH',
      body: settings,
    }),

  // PATCH /companies/:companyId/projects/:projectId/slug — change the app's
  // web address. The old address stops working immediately and the freed
  // name is re-claimable. Sends the slug literally — the API validates
  // rather than slugifies, so don't "help" by transforming it here.
  //
  // TWO shapes of success, because the two cases genuinely differ. An app
  // that never deployed is done when this resolves, and answers with the
  // updated Project. A live one is a migration measured in minutes, so it
  // answers 202 {moving: true, ...} and the real outcome has to be polled
  // from slugChangeStatus below. Check `moving` before trusting the body
  // to be a Project.
  //
  // Error `code`s worth branching on: app_name_taken, app_name_reserved,
  // invalid_app_name, app_name_too_short, app_name_too_long,
  // deploy_in_progress, no_current_deployment, slug_change_cooldown,
  // rename_in_progress, app_state_unknown.
  changeSlug: (companyId: string, projectId: string, slug: string) =>
    api<Project | SlugChangeAccepted>(`/companies/${companyId}/projects/${projectId}/slug`, {
      method: 'PATCH',
      body: { slug },
    }),

  // GET /companies/:companyId/projects/:projectId/slug — outcome of a live
  // address change. 404 (HnsError, code "no_rename") once the server has
  // forgotten it, which for a caller that has been polling means it should
  // fall back to reading the project's current slug.
  slugChangeStatus: (companyId: string, projectId: string) =>
    api<SlugChangeStatus>(`/companies/${companyId}/projects/${projectId}/slug`),

  // PATCH /companies/:companyId/projects/:projectId/memory — set requested
  // memory in MB. Applies on next deploy only.
  setMemory: (companyId: string, projectId: string, memoryMb: number) =>
    api<Project>(`/companies/${companyId}/projects/${projectId}/memory`, {
      method: 'PATCH',
      body: { memoryMb },
    }),

  // PATCH .../lock — turn the lock on or off. Takes effect within seconds,
  // no redeploy. 409 (code "orphan_project") for a temporary app: nobody
  // owns it, so there is nobody who could sign in.
  setLock: (companyId: string, projectId: string, locked: boolean) =>
    api<Project>(`/companies/${companyId}/projects/${projectId}/lock`, {
      method: 'PATCH',
      body: { locked },
    }),

  // PUT .../lock/password — set or replace the app's password (8 to 200
  // characters). The old one is never asked for: the owner is already
  // signed in, and a forgotten password would otherwise be stuck forever.
  // Every change signs every visitor out of the app.
  setLockPassword: (companyId: string, projectId: string, password: string) =>
    api<Project>(`/companies/${companyId}/projects/${projectId}/lock/password`, {
      method: 'PUT',
      body: { password },
    }),

  // DELETE .../lock/password — sign-in only from now on.
  removeLockPassword: (companyId: string, projectId: string) =>
    api<Project>(`/companies/${companyId}/projects/${projectId}/lock/password`, {
      method: 'DELETE',
    }),

  // POST .../lock/prompt-seen — the owner answered "Make this app private?",
  // either way. Idempotent, so both buttons can call it without checking.
  lockPromptSeen: (companyId: string, projectId: string) =>
    api<Project>(`/companies/${companyId}/projects/${projectId}/lock/prompt-seen`, {
      method: 'POST',
    }),

  // POST /companies/:companyId/projects/:projectId/move — hand the app to
  // another workspace the person is in. Ownership only: same address, same
  // id, no redeploy. Answers the project in its new workspace. Error codes
  // worth branching on: same_workspace, no_access, rename_in_progress,
  // deploy_in_progress, plan_limit_reached, move_conflict.
  move: (companyId: string, projectId: string, targetCompanyId: string) =>
    api<ProjectMoveResult>(`/companies/${companyId}/projects/${projectId}/move`, {
      method: 'POST',
      body: { targetCompanyId },
    }),

  // DELETE /companies/:companyId/projects/:projectId — delete the record
  // (does not stop the running app yet).
  remove: (companyId: string, projectId: string) =>
    api<null>(`/companies/${companyId}/projects/${projectId}`, { method: 'DELETE' }),
};
