/**
 * Every query key, in one place. Everything that belongs to a workspace
 * starts with ['ws', companyId], so:
 * - two workspaces can never share an answer, and
 * - leaving a workspace clears one branch (see ./lifecycle).
 */
const ws = (companyId: string) => ['ws', companyId] as const;
const app = (companyId: string, projectId: string) =>
  [...ws(companyId), 'project', projectId] as const;

export const keys = {
  /** The whole workspace: what switching away removes. */
  workspace: ws,

  projects: (companyId: string) => [...ws(companyId), 'projects'] as const,
  trash: (companyId: string) => [...ws(companyId), 'trash'] as const,
  permissions: (companyId: string) => [...ws(companyId), 'permissions'] as const,
  company: (companyId: string) => [...ws(companyId), 'company'] as const,
  members: (companyId: string) => [...ws(companyId), 'members'] as const,
  inviteLink: (companyId: string) => [...ws(companyId), 'invite-link'] as const,
  joinRequests: (companyId: string) => [...ws(companyId), 'join-requests'] as const,
  storage: (companyId: string) => [...ws(companyId), 'storage'] as const,
  tokens: (companyId: string) => [...ws(companyId), 'tokens'] as const,
  billing: (companyId: string) => [...ws(companyId), 'billing'] as const,
  integrations: (companyId: string) => [...ws(companyId), 'integrations'] as const,
  showcasePages: (companyId: string) => [...ws(companyId), 'showcase-pages'] as const,
  showcaseMine: (companyId: string) => [...ws(companyId), 'showcase-mine'] as const,
  showcasePage: (companyId: string, collectionId: string) =>
    [...ws(companyId), 'showcase-page', collectionId] as const,

  /** One app and everything under it. */
  project: app,
  projectDetail: (companyId: string, projectId: string) =>
    [...app(companyId, projectId), 'detail'] as const,
  incidents: (companyId: string, projectId: string) =>
    [...app(companyId, projectId), 'incidents'] as const,
  deployments: (companyId: string, projectId: string) =>
    [...app(companyId, projectId), 'deployments'] as const,
  previews: (companyId: string, projectId: string) =>
    [...app(companyId, projectId), 'previews'] as const,
  domains: (companyId: string, projectId: string) =>
    [...app(companyId, projectId), 'domains'] as const,
  envVars: (companyId: string, projectId: string) =>
    [...app(companyId, projectId), 'env-vars'] as const,
  files: (companyId: string, projectId: string) => [...app(companyId, projectId), 'files'] as const,
  appAccess: (companyId: string, projectId: string) =>
    [...app(companyId, projectId), 'access'] as const,
  schedules: (companyId: string, projectId: string) =>
    [...app(companyId, projectId), 'schedules'] as const,
  alerts: (companyId: string, projectId: string) =>
    [...app(companyId, projectId), 'alerts'] as const,
  analytics: (companyId: string, projectId: string, range: string) =>
    [...app(companyId, projectId), 'analytics', range] as const,

  /** Not tied to a workspace. */
  plans: () => ['plans'] as const,
  referral: () => ['referral'] as const,
  joinableWorkspaces: () => ['joinable-workspaces'] as const,
};
