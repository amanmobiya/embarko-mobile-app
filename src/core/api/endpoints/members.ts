// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type {
  AccessLevel,
  AppAccess,
  AppAccessList,
  AppGrant,
  InviteBatch,
  InviteBatchInput,
  InviteInput,
  InviteLink,
  InviteLinkSettings,
  JoinRequest,
  Member,
  MembersList,
  MyPermissions,
  PendingInvite,
  RecentJoin,
  RoleChange,
  WorkspaceRole,
} from '@/shared/types';

// Roles and app access, invites, the invite link and join requests. All of
// it is hostnsoft-api; adding and removing people on the sign-in service is
// done there, as the caller.
export const membersApi = {
  // GET /companies/:companyId/members — everyone, with role and app access,
  // plus invites waiting for someone to join.
  list: (companyId: string) => api<MembersList>(`/companies/${companyId}/members`),

  // GET /companies/:companyId/members/:userId — one member, same shape.
  get: (companyId: string, userId: string) =>
    api<Member>(`/companies/${companyId}/members/${userId}`),

  // PATCH /companies/:companyId/members/:userId — change their role and, for
  // a Member, their access. Leaving "chosen" clears their app grants.
  update: (companyId: string, userId: string, change: RoleChange) =>
    api<Member>(`/companies/${companyId}/members/${userId}`, { method: 'PATCH', body: change }),

  // PUT .../members/:userId/apps — replace the apps a Member with access
  // "chosen" can reach (an app left out: no access).
  setApps: (companyId: string, userId: string, grants: AppGrant[]) =>
    api<Member>(`/companies/${companyId}/members/${userId}/apps`, {
      method: 'PUT',
      body: { grants },
    }),

  // DELETE /companies/:companyId/members/:userId — take them out of the
  // workspace (sign-in and roles). Not yourself; the last Owner stays.
  remove: (companyId: string, userId: string) =>
    api<null>(`/companies/${companyId}/members/${userId}`, { method: 'DELETE' }),

  // POST /companies/:companyId/invites — record their role and access and
  // send the invite email. members.manage.
  invite: (companyId: string, invite: InviteInput) =>
    api<PendingInvite>(`/companies/${companyId}/invites`, { method: 'POST', body: invite }),

  // POST /companies/:companyId/invite-batches — many invites at once.
  // Answers 202 straight away; they go out in the background. members.manage.
  inviteMany: (companyId: string, batch: InviteBatchInput) =>
    api<InviteBatch>(`/companies/${companyId}/invite-batches`, { method: 'POST', body: batch }),

  // GET /companies/:companyId/invite-batches — ones still sending, and
  // finished ones nobody has dismissed yet. members.manage.
  inviteBatches: (companyId: string) =>
    api<InviteBatch[]>(`/companies/${companyId}/invite-batches`),

  // POST .../invite-batches/:batchId/dismiss — hide a finished one.
  dismissInviteBatch: (companyId: string, batchId: string) =>
    api<null>(`/companies/${companyId}/invite-batches/${batchId}/dismiss`, { method: 'POST' }),

  // DELETE /companies/:companyId/invites/:inviteId — take back an invite
  // (and the workspace seat it already added). members.manage.
  cancelInvite: (companyId: string, inviteId: string) =>
    api<null>(`/companies/${companyId}/invites/${inviteId}`, { method: 'DELETE' }),

  // POST .../invites/:inviteId/resend — the invite email again (429 within
  // 10 minutes of the last send).
  resendInvite: (companyId: string, inviteId: string) =>
    api<PendingInvite>(`/companies/${companyId}/invites/${inviteId}/resend`, { method: 'POST' }),

  // POST /companies/:companyId/transfer-ownership — Owner only: they become
  // Owner, you become Admin.
  transferOwnership: (companyId: string, userId: string) =>
    api<Member>(`/companies/${companyId}/transfer-ownership`, { method: 'POST', body: { userId } }),

  // GET /companies/:companyId/activity/joins — who joined lately, newest first.
  recentJoins: (companyId: string) =>
    api<{ joins: RecentJoin[] }>(`/companies/${companyId}/activity/joins`),

  // The invite link. GET never makes one; ensure (POST) does. members.manage.
  getLink: (companyId: string) =>
    api<{ link: InviteLink | null }>(`/companies/${companyId}/invite-link`),
  ensureLink: (companyId: string) =>
    api<{ link: InviteLink }>(`/companies/${companyId}/invite-link`, { method: 'POST' }),
  updateLink: (companyId: string, settings: InviteLinkSettings) =>
    api<{ link: InviteLink }>(`/companies/${companyId}/invite-link`, {
      method: 'PATCH',
      body: settings,
    }),
  resetLink: (companyId: string) =>
    api<{ link: InviteLink }>(`/companies/${companyId}/invite-link/reset`, { method: 'POST' }),
  disableLink: (companyId: string) =>
    api<{ link: null }>(`/companies/${companyId}/invite-link/disable`, { method: 'POST' }),

  // People asking to join through the link. members.manage.
  // A read that changes data: it lets in everyone the invite link allows. So
  // it empties the shared reads like a write, or the member list read that
  // follows could join one begun before they were let in.
  joinRequests: (companyId: string) =>
    api<{ requests: JoinRequest[] }>(`/companies/${companyId}/join-requests`),
  approveRequest: (
    companyId: string,
    requestId: string,
    choice: { role?: WorkspaceRole; access?: AppAccess } = {},
  ) =>
    api<null>(`/companies/${companyId}/join-requests/${requestId}/approve`, {
      method: 'POST',
      body: choice,
    }),
  rejectRequest: (companyId: string, requestId: string) =>
    api<null>(`/companies/${companyId}/join-requests/${requestId}/reject`, { method: 'POST' }),

  // One app's people — its Share panel. Setting a level only works for a
  // Member on chosen apps (409 not_chosen otherwise). For someone on every
  // app, Share first moves them to chosen (update + setApps) or changes
  // the workspace level. It does not call setAppAccess in that case.
  appAccess: (companyId: string, projectId: string) =>
    api<AppAccessList>(`/companies/${companyId}/projects/${projectId}/access`),
  setAppAccess: (companyId: string, projectId: string, userId: string, level: AccessLevel | null) =>
    api<null>(`/companies/${companyId}/projects/${projectId}/access/${userId}`, {
      method: 'PUT',
      body: { level },
    }),
  // POST …/access/:userId/notify — email one member that this app is shared
  // with them. It changes nothing: the API reads their level as it is now,
  // and sends at most one email per person per app. Call it only after the
  // person sharing has seen who it goes to and what it says (SharePanel).
  notifyAppShared: (companyId: string, projectId: string, userId: string) =>
    api<
      { sent: true } | { sent: false; reason: 'no_access' | 'already_told' | 'no_email' | 'failed' }
    >(`/companies/${companyId}/projects/${projectId}/access/${userId}/notify`, { method: 'POST' }),

  // POST …/projects/:projectId/announce — E05 "Tell your team?". Emails the
  // picked members who can open the app, once each; never changes access.
  // `skipped` says who was left out and why; "failed" ones can be retried.
  announce: (companyId: string, projectId: string, userIds: string[]) =>
    api<{
      sent: string[];
      skipped: { userId: string; reason: 'no_access' | 'already_told' | 'no_email' | 'failed' }[];
    }>(`/companies/${companyId}/projects/${projectId}/announce`, {
      method: 'POST',
      body: { userIds },
    }),

  // GET /me/permissions?companyId= — what the signed-in person may do here.
  myPermissions: (companyId: string) =>
    api<MyPermissions>(`/me/permissions?companyId=${encodeURIComponent(companyId)}`),
};
