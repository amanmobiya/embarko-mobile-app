/**
 * Copied from the web panel: hostnsoft app/lib/types.ts (commit 74cb371).
 * These are the shapes hostnsoft-api returns. Change them there first, then
 * copy the file again; do not edit it here.
 */

// Control-plane types for the Embarko console.
// These mirror the hostnsoft-api data model exactly (see the API reference).
// The console talks to that API through the Next.js BFF proxy under /api/hns/*,
// so these shapes are the wire shapes the proxy passes through untouched.

export type MemberStatus = "invited" | "active";

// hostnsoft-api deployment status. Only these three exist server-side.
export type DeploymentStatus = "success" | "failed" | "in_progress";

// Live health, resolved per-request from hostnsoft-deploy's Nomad allocation
// status. The list endpoint carries it too, so a card can say whether an app is
// up without fetching each project in turn.
export type ProjectHealth =
  | "running" // healthy, actively serving traffic
  | "starting" // just deployed / redeploying, allocation not placed yet
  | "crashed" // allocation failed or was lost — needs attention
  | "stopped" // job exists but isn't running (rare in normal use)
  | "asleep" // scaled to zero after hours with no visitor; wakes on the next visit. Shown as Live (HealthPill); never named to members. From hostnsoft-deploy's status call.
  | "not_deployed" // no Nomad job for this slug yet — normal before the first deploy
  | "in_trash" // moved to the Trash by its team (hostnsoft-api docs/trash.md); only on the Trash list and get-one
  | "unknown"; // couldn't reach hostnsoft-deploy; never blocks the request

// The logged-in user plus the companies they belong to. From GET /auth/me and
// the /auth/msg91/exchange response.
export interface CompanyMembershipSummary {
  companyId: string;
  companyName: string;
  status?: MemberStatus;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  // Their 36Blocks profile photo; null or absent draws initials.
  avatarUrl?: string | null;
}

export interface MeResponse extends AuthUser {
  companies: CompanyMembershipSummary[];
  // Platform-wide admin flag from the identity backend. Gates the /admin
  // surfaces; absent for ordinary users, so treat a missing value as false.
  isSuperAdmin?: boolean;
  // false when identity came from the MSG91 proxy because hostnsoft-api
  // (the data backend) was unreachable — the user is logged in, but company/
  // project data can't be loaded until the backend is up.
  apiConnected?: boolean;
}

export interface Company {
  id: string;
  name: string;
  createdAt: string;
  msg91Id: string | null;
}

// A row from GET /companies — company plus the caller's status in it.
export interface CompanyWithMembership extends Company {
  status: MemberStatus;
}

// GET /companies/:id — detail with counts.
export interface CompanyDetail extends Company {
  projectCount: number;
  /** The workspace's deploy limit today, across all its apps. */
  deployLimit?: DeployLimit;
  /** How many server apps the workspace runs against its plan (static sites
   *  are not counted). */
  appLimit?: { limit: number; used: number; reached: boolean; canUpgrade: boolean };
}

// Deploy limits (hostnsoft-api docs/deploy-limits.md). On an app: that app's
// own limit; on the workspace: all its apps together. `reached` is the one
// thing the panel acts on. Optional on both so an older API still type-checks.
export interface DeployLimit {
  plan: "orphan" | "free" | "paid";
  limit: number;
  used: number;
  reached: boolean;
  /** Is there a higher plan to move to? Only then is Upgrade offered. */
  canUpgrade: boolean;
  period: "total" | "day";
  /** When today's count starts again (00:00 UTC); null for a temporary app. */
  resetsAt: string | null;
}

// ------------------------------------------------------------------- Roles
// What a person may do in a workspace (hostnsoft-api lib/permissions.ts).
// Who is in the workspace at all stays with the members embed.
//
// Owner and Admin reach every app fully; Billing reaches none. A Member has
// one access level on every app (AppAccess), or only the apps they were
// given ("chosen"), and always "Can edit" on the apps they added. Inviting,
// removing and changing roles or access is members.manage.
export type WorkspaceRole = "owner" | "admin" | "member" | "billing";
// Access to one app, lowest first; each includes everything below it.
//   use   (Can use) open and use it, its Context and history, comment
//   edit  (Can contribute) + their AI prepares changes for someone with
//           "Can edit" (full) to approve, read logs (the live app doesn't change)
//   full  (Can edit) + publish, restore, settings, secrets, domains, share, delete, move
export type AccessLevel = "use" | "edit" | "full";
// A Member's access across the workspace: one level on every app (including
// apps added later), or "chosen" — only the apps listed in their grants.
export type AppAccess = AccessLevel | "chosen";
export type Permission =
  | "workspace.manage"
  | "members.manage"
  | "billing.manage"
  | "tokens.manage"
  | "app.create"
  | "app.delete"
  | "app.deploy"
  | "app.settings"
  | "app.view"
  | "app.logs"
  | "app.move"
  | "app.edit";

export interface AppGrant {
  projectId: string;
  level: AccessLevel;
}

// One member, the same shape from the list, get-one and every change.
export interface Member {
  userId: string;
  name: string | null;
  email: string | null;
  avatarUrl?: string | null;
  role: WorkspaceRole;
  // false = never given a role; they count as an Admin.
  roleIsSet: boolean;
  // A Member's access; null for other roles.
  access: AppAccess | null;
  // With access "chosen": the apps they were given and how far. Else empty.
  apps: AppGrant[];
  isYou: boolean;
  // When they last did anything here; null if not seen since that started
  // being recorded. Optional: older API replies don't carry it.
  lastActiveAt?: string | null;
}

export interface PendingInvite {
  id: string;
  email: string;
  role: WorkspaceRole;
  // As on Member: null unless role is "member".
  access: AppAccess | null;
  apps: AppGrant[];
  // Their userId. Whoever sent an invite may cancel it; anyone else's
  // takes members.manage.
  invitedBy: string;
  createdAt: string;
  // Last time the invite email went out (create or resend).
  lastSentAt?: string;
}

// The workspace's invite link (hostnsoft-api services/inviteLinks.ts).
//   anyone       any signed-in person can ask to join
//   domain       only people signed in with an email on `domains`
//   invite_only  only people already invited by email
// Every join through it is a request an Owner or Admin approves.
export type InviteLinkRule = "anyone" | "domain" | "invite_only";

export interface InviteLink {
  id: string;
  url: string;
  rule: InviteLinkRule;
  domains: string[];
  // Member or Billing only; access is workspace-wide (never "chosen").
  role: WorkspaceRole;
  access: AppAccess;
  createdBy: string;
  createdAt: string;
  lastUsedAt: string | null;
  uses: number;
  active: boolean;
}

export interface InviteLinkSettings {
  rule?: InviteLinkRule;
  domains?: string[];
  role?: "member" | "billing";
  access?: AccessLevel;
}

// GET /invite-links/:code — all a join page may show before someone is in.
export interface InviteLinkPreview {
  workspaceName: string;
  inviterName: string | null;
  role: WorkspaceRole;
  access: AppAccess;
  rule: InviteLinkRule;
  domains: string[];
}

export type JoinResult =
  | { status: "member"; companyId: string }
  | { status: "requested"; companyId: string; eligible: boolean };

// GET /me/joinable-workspaces — workspaces that allow the caller's email
// domain, which they aren't in yet. `requested`: they already asked.
export interface JoinableWorkspace {
  companyId: string;
  name: string;
  requested: boolean;
}

export interface JoinRequest {
  id: string;
  userId: string;
  name: string | null;
  email: string;
  // The link's rule (or an allowed domain) already lets them in. Such a
  // request approves itself the next time an Owner or Admin uses the panel;
  // one still listed means that failed, so approving is the only step.
  eligible: boolean;
  reason: string | null;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export interface RecentJoin {
  userId: string;
  name: string | null;
  email: string | null;
  avatarUrl?: string | null;
  at: string;
}

// GET /companies/:cid/projects/:pid/access — the app's Share panel.
// source: where their level comes from.
//   app        this app alone; Share changes it with one call
//   workspace  the same level on every app; Share can keep the other apps
//              and limit them to this one, or change every app
//   role       Owner or Admin (always full); not changed from Share
//   creator    they added this app (always full)
export type AccessSource = "role" | "creator" | "workspace" | "app";

export interface AppAccessList {
  people: {
    userId: string;
    name: string | null;
    email: string | null;
    avatarUrl?: string | null;
    role: WorkspaceRole;
    level: AccessLevel;
    source: AccessSource;
    isYou: boolean;
  }[];
  // Members on chosen apps who don't have this one yet.
  canAdd: { userId: string; name: string | null; email: string | null; avatarUrl?: string | null }[];
  complete: boolean;
}

export interface MembersList {
  members: Member[];
  // false when the identity service couldn't list everyone; the list then
  // holds only people we already know about.
  complete: boolean;
  invites: PendingInvite[];
}

// PATCH /companies/:companyId/members/:userId — role, and a Member's access.
// Moving off "chosen" (or off Member) clears their app grants; the chosen
// apps themselves are their own call (PUT .../apps).
export interface RoleChange {
  role: WorkspaceRole;
  access?: AppAccess;
}

// POST /companies/:companyId/invites — the API sends the invite email too.
export interface InviteInput {
  email: string;
  role: WorkspaceRole;
  access?: AppAccess;
  // With access "chosen": the apps they get, and how far.
  grants?: AppGrant[];
}

// Many invites at once (an import), sent in the background by hostnsoft-api
// (services/inviteBatches.ts). `done` of `total` have been tried so far.
export interface InviteBatchInput {
  emails: string[];
  role: WorkspaceRole;
  access?: AppAccess;
  grants?: AppGrant[];
}

export interface InviteBatch {
  id: string;
  status: "running" | "done";
  role: WorkspaceRole;
  total: number;
  done: number;
  sent: number;
  // The ones that didn't go out, and why in words.
  failures: { email: string; error: string }[];
  invitedBy: string;
  createdAt: string;
  finishedAt: string | null;
}

// GET /me/permissions — so the UI can hide what the person can't do.
export interface MyPermissions {
  companyId: string;
  userId: string;
  role: WorkspaceRole;
  roleIsSet: boolean;
  access: AppAccess | null;
  permissions: Permission[];
  // Every app they can see, with their level and what it lets them do.
  apps: { projectId: string; level: AccessLevel; permissions: Permission[] }[];
}

export interface Project {
  id: string;
  // null only for an unclaimed orphan (anonymous) deploy.
  companyId: string | null;
  slug: string;
  name: string;
  memoryMb: number;
  /** "static": a plain site served from its files — no process, so no env
   *  vars, memory or logs. "service": built and run as a server app. */
  kind: "static" | "service";
  // Anonymous-deploy state: a deploy nobody has claimed yet, and when that
  // window runs out.
  isOrphan: boolean;
  orphanExpiresAt: string | null;
  /** Who added the app, for the card's "Added by" line. Null when nobody
   *  did (an anonymous deploy, a workspace token), when the name can't be
   *  read, or from an API that predates the field. List route only. */
  createdByName?: string | null;
  // That member's 36Blocks photo; null or absent draws initials.
  createdByAvatarUrl?: string | null;
  /** The deploy currently serving this project, null before the first one. */
  currentDeploymentId: string | null;
  /** How that deploy ended. Null before anything has been deployed. */
  status: DeploymentStatus | null;
  health: ProjectHealth;
  /** Scheduled jobs: how many, and how many are failing right now. A failing
   *  one makes the app "Needs attention" (HealthPill). Optional so an API
   *  that predates schedules still type-checks. */
  /** Set while Embarko has paused the app because it kept failing: it is
   *  stopped and visitors see a short "paused" page. The owner's next
   *  successful deploy starts it again. hostnsoft-api docs/admin-pause.md */
  pausedAt?: string | null;
  pausedReason?: string | null;
  /** How many previews the app has (list and get-one; hostnsoft-api previewCount).
   *  Absent from an API that predates it: draw nothing. */
  previewCount?: number;
  /** This app's deploy limit today (hostnsoft-api docs/deploy-limits.md). */
  deployLimit?: DeployLimit;
  schedules?: ScheduleSummary;
  /** App Lock (docs/App-lock-req.md in hostnsoft-api). When locked, every
   *  request to the app's address is turned away until the visitor signs in
   *  with an account from this workspace, or types the app's password. The
   *  API never sends the password hash — only whether one is set. */
  isLocked: boolean;
  hasPassword: boolean;
  /** Bumped on every lock change; the gate's cookies for older versions die. */
  lockVersion: number;
  /** When the owner answered "Make this app private?" (either way). Null
   *  until they do, which is what keeps the card on screen. */
  /** The one-time "make this app private?" card was answered. */
  lockPromptSeen: boolean;
  /** Whether members with "Can contribute" may download the app's code.
   *  Can edit always may. On unless the owner turned it off; optional so
   *  an API that predates it still type-checks. */
  sourceDownloadEnabled?: boolean;
  /** Whether people who can contribute may try changes on previews, and
   *  whether a new preview starts with a copy of live's data (previews plan
   *  P1.0). Optional so an API that predates them still type-checks. */
  previewsEnabled?: boolean;
  previewDataCopy?: boolean;
  /** Moved to the Trash by its team (hostnsoft-api docs/trash.md): off the list,
   *  read-only, deleted for good at `purgeAt` unless restored. The key is
   *  present (null) on every row from an API that has the Trash, and absent
   *  from one that can't: that is how the panel knows to offer Move to Trash
   *  (`canTrash`). */
  trashedAt?: string | null;
  trashedBy?: string | null;
  /** When it is deleted for good: trashedAt + 30 days. */
  purgeAt?: string | null;
  /** Visitors already get the page (false for ~15 s after trashing). */
  offline?: boolean;
  /** Who moved it to the Trash, from the Trash list. */
  trashedByName?: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  /** When the app last received a request (a traffic hit), not when the
   *  project record changed. Absent until the list endpoint sends it; null
   *  when it has never been hit. The apps list shows it only when present. */
  lastRequestAt?: string | null;
}

/** GET /public/app-locks/:slug — what the lock page needs to draw itself. */
export interface AppLockInfo {
  name: string;
  slug: string;
  hasPassword: boolean;
}

/** A pass for one app host. `callbackUrl` is on the app's own hostname: it
 *  sets the cookie there and sends the visitor on to where they were going. */
export interface AppLockPass {
  pass: string;
  callbackUrl: string;
}

export interface ScheduleSummary {
  count: number;
  failing: number;
}

/** One run of a scheduled job. `responseExcerpt` is the start of what the
 *  app replied, often a one-line summary of what the job did. */
export interface ScheduleRun {
  id: string;
  trigger: "schedule" | "manual";
  outcome: "running" | "ok" | "failed" | "skipped";
  terminal: boolean;
  httpStatus: number | null;
  error: string | null;
  responseExcerpt: string | null;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
}

/** One page of a job's run history. Runs beyond `kept` (per job) are deleted. */
export interface ScheduleRunsPage {
  runs: ScheduleRun[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  kept: number;
}

/** A timed call into the app, declared in its embarko.json. Read-only here:
 *  the AI changes schedules, the panel shows them. */
export interface Schedule {
  id: string;
  name: string | null;
  cron: string;
  timezone: string;
  path: string;
  url: string;
  enabled: boolean;
  nextRunAt: string | null;
  failing: boolean;
  consecutiveFailures: number;
  lastRun: ScheduleRun | null;
  createdAt: string;
  updatedAt: string;
}

/** GET one returns the same shape the list does; the name is kept because it
 *  reads better at call sites that fetch a single project. */
export type ProjectDetail = Project;

// POST .../projects/:projectId/move — the app as it now is, in its new
// workspace (same shape as GET one), and where it went from/to.
export interface ProjectMoveResult {
  project: ProjectDetail;
  from: string;
  to: string;
  // True when the two workspaces are on different plans, so the "Hosted on
  // Embarko" footer is being added or removed on the live app.
  footerResync: boolean;
}

/** POST /companies/:companyId/orphans/claim — the app now belongs to the
 *  company and won't be deleted. `applied` says whether the running image
 *  was re-pushed without the temporary-app notice straight away; when it
 *  couldn't be (no recorded image to re-push), the notice goes with the
 *  next deploy instead. */
export interface OrphanClaimResult {
  project: Project;
  applied: boolean;
  deploymentId: string | null;
  bannerClearsOn: "now" | "next_deploy";
}

/** 202 from PATCH .../slug for an app that is live: the move is running in
 *  the background and its outcome comes from SlugChangeStatus, not here. */
export interface SlugChangeAccepted {
  moving: true;
  from: string;
  to: string;
  statusUrl: string;
}

/** How a live address change ended. The server forgets it a while after it
 *  finishes, so a poller that gets a 404 should read the project instead. */
export type SlugChangeStatus = {
  state: "in_progress" | "succeeded" | "failed";
  from: string;
  to: string;
  startedAt: string;
  finishedAt?: string;
  /** Present only on "failed". */
  code?: string;
  reason?: string;
};

// ------------------------------------------------------------ Integrations
// Whether one app has Integrations on. The engine behind this is never
// named in the panel (hostnsoft-api docs/integrations.md).

// The workspace switch. Off until an Owner turns it on; canChange is
// whether the signed-in person is an Owner.
export interface IntegrationsWorkspaceState {
  enabled: boolean;
  canChange: boolean;
}

export interface IntegrationsAppState {
  enabled: boolean;
  // The settings the app reads; named so the UI needn't hardcode them.
  envVars: string[];
  appliesWhen: string;
}

export interface EnvVar {
  id: string;
  projectId: string;
  key: string;
  // null when valueHidden: the person can see the app but not change its
  // settings, so they see which variables are set, not what they hold.
  value: string | null;
  valueHidden: boolean;
  updatedAt: string;
  updatedBy: string | null;
}

// What a token may reach. "user": acts as the person who made it, in every
// workspace they're in (shown as "Just me"); this workspace is only where
// its new apps go. "workspace": this workspace's apps only, whoever made it
// (shown as "Whole workspace") — for CI and shared machines.
export type DeployTokenKind = "user" | "workspace";

// List view of a deploy token — the raw secret is never included here.
// Create and rotate return the same fields plus the secret.
export interface DeployToken {
  id: string;
  label: string;
  tokenPrefix: string;
  createdAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
  source: "dashboard" | "agent" | "connector";
  kind: DeployTokenKind;
  // Proxy user id of whoever made it — for a "user" token, who it acts as.
  createdBy: string;
}

// Create/rotate response — the one time the raw token is returned.
export interface DeployTokenSecret extends DeployToken {
  prefix: string;
  token: string;
  // Only present on rotate: how long the old token keeps working.
  oldTokenValidUntil?: string;
}

export interface Deployment {
  id: string;
  projectId: string;
  version: string; // "v1", "v2", ... — unique per project, use as the row key
  appVersion: string; // not unique, may repeat
  imageTag: string | null;
  memoryMb: number | null;
  status: DeploymentStatus;
  errorDetail: string | null;
  triggeredBy: string | null;
  /** "dashboard" (a person here), "agent" (anything using a deploy token) or
   *  "embarko" (the Embarko team, e.g. raising memory). Null on a few rows
   *  older than the field. */
  source: "dashboard" | "agent" | "embarko" | null;
  /** Why the deploy happened, in words for the app's owner, when they didn't
   *  make it themselves ("Memory increased from 256 MB to 512 MB…"). */
  note: string | null;
  /** The agent's own name for itself ("claude-code", "chatgpt"...), when it
   *  sent one. Self-reported. */
  agentName: string | null;
  /** Whether this is the deploy currently serving traffic. Exactly one row
   *  carries it, and a rollback moves it onto the new row it creates rather
   *  than onto the deploy being restored. */
  isCurrent: boolean;
  /** Embarko kept this deploy's code, so it can be downloaded. False for
   *  deploys before code was kept, and for ones too big to keep. */
  hasSource?: boolean;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
}

/** A 10-minute link to one deploy's code (a .tar.gz). */
/** A preview: a change being tried at its own address, beside live
 *  (GET .../previews; hostnsoft-api services/previews.ts previewView). */
export interface Preview {
  id: string;
  name: string;
  slug: string;
  url: string;
  /** "deploying" | "live" | "failed" | "shipped" (put live; it keeps running). */
  status: "deploying" | "live" | "failed" | "shipped";
  /** Who made it: their person id, or a key's label. */
  createdBy: string;
  createdAt: string;
  /** Last deploy or visit. */
  lastActiveAt: string;
  currentDeploymentId: string | null;
  baseDeploymentId: string | null;
  shippedAt: string | null;
  shippedBy: string | null;
  /** Null until someone asks for a review (previews plan P2.1). "ready": the
   *  maker asked someone who can edit to look; "not_yet": they said not yet. */
  review: { status: "ready" | "not_yet"; requestedAt: string | null; requestedBy: string | null; decidedAt: string | null; decidedBy: string | null } | null;
  /** What the change is, in its maker's own words: sent with the deploy or
   *  written when asking for a review (P2.2, first release). Null until written. */
  note: { text: string; by: string | null; writtenAt: string | null } | null;
  /** 3-6 plain sentences on what the preview changes, written by an AI from
   *  the code (P2.2). Null until written, or once a new deploy made it stale. */
  summary: { points: string[]; writtenAt: string | null } | null;
}

/** What putting a preview live would change in the app's scheduled tasks. */
export interface ScheduleChanges {
  added: { cron: string; path: string; timezone: string; name?: string }[];
  removed: { cron: string; path: string; timezone: string; name: string | null }[];
  changed: { path: string; from: { cron: string; timezone: string; name: string | null; enabled: boolean }; to: { cron: string; path: string; timezone: string; name?: string } }[];
}

/** POST .../previews/:id/ship, accepted (202): poll statusUrl. */
export interface ShipAccepted {
  accepted: true;
  deploymentId: string;
  version: string;
  shippedFrom: { previewId: string; name: string; version: string };
  scheduleChanges: ScheduleChanges | null;
  statusUrl: string;
}

/** POST .../previews/:id/ship with updateIfBehind, when live had moved on:
 *  nothing went live; live's changes are being brought into the preview (P2.4). */
export interface ShipUpdating {
  accepted: true;
  shipped: false;
  updating: true;
  merged: { live: { id: string; version: string } };
}

export interface SourceDownload {
  url: string;
  expiresAt: string;
  filename: string;
  bytes: number | null;
  deploymentId: string;
  version: string;
  isLive: boolean;
}

// ------------------------------------------------------------- Custom domains
// A client-owned domain attached to a project. `domain` is unique platform-wide.

export type DomainStatus = "pending_dns" | "active" | "failed";

// Which shape the API classified the domain as, and therefore which record it
// asks for: an apex supports A or provider-side flattening, a subdomain CNAME.
export type DomainKind = "apex" | "subdomain";

// The DNS record the user has to create at their own registrar. The API picks
// the type from the domain's shape; apexAlias offers optional root flattening.
export interface DomainInstructions {
  type: "CNAME" | "A";
  name: string;
  value: string;
  // Only for root domains: use with a DNS provider supporting flattening
  // or arbitrary-hostname ALIAS/ANAME. Omitted by older API versions.
  apexAlias?: { type: "CNAME"; name: string; value: string };
}

export interface Domain {
  domain: string;
  status: DomainStatus;
  // ONLY returned by register (201) and by a verify that didn't resolve (422).
  // The list endpoint omits it, so rows read back on a later visit arrive with
  // no record attached — see how the Domain page recovers it.
  instructions?: DomainInstructions;
  // Why the last verify didn't resolve — only on a failed verify.
  error?: string;

  // Present on rows from the list endpoint, absent from register/verify.
  id?: string;
  projectId?: string;
  type?: DomainKind;
  lastVerifiedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

// ------------------------------------------------------------------ Billing
// Billing lives in Lago (plans, customers, subscriptions) and Stripe (saved
// cards). hostnsoft-api passes Lago objects through mostly untouched, so these
// are Lago's snake_case wire shapes, trimmed to what the console renders.

export interface BillingPlan {
  lago_id: string;
  name: string;
  code: string;
  description?: string | null;
  interval: string; // "monthly" | "yearly" | "weekly" | "quarterly"
  amount_cents: number;
  amount_currency: string;
  trial_period?: number | null;
  pay_in_advance?: boolean;
}

// "active" is the plan in force; a "pending" one alongside it is a scheduled
// downgrade that takes effect at the end of the current period.
export type BillingSubscriptionStatus = "active" | "pending" | string;

export interface BillingSubscription {
  lago_id: string;
  external_id: string;
  external_customer_id: string;
  plan_code: string;
  status: BillingSubscriptionStatus;
  name?: string | null;
  started_at?: string | null;
  ending_at?: string | null;
  subscription_at?: string | null;
  created_at?: string;
  current_billing_period_started_at?: string | null;
  current_billing_period_ending_at?: string | null;
  // Present on status responses only: the full plan, or null if the code no
  // longer exists in Lago.
  plan?: BillingPlan | null;
}

// GET /companies/:id/billing. Empty list = billing not set up yet.
export interface BillingStatus {
  subscriptions: BillingSubscription[];
}

// GET /companies/:id/billing/payment-methods — trimmed Stripe payment method.
export interface PaymentMethod {
  id: string;
  type: string;
  isDefault: boolean;
  created: number; // unix seconds
  card?: {
    brand: string;
    last4: string;
    expMonth: number;
    expYear: number;
    funding?: string;
    country?: string | null;
  };
  billingDetails: {
    name: string | null;
    email: string | null;
  };
}

// ---------------------------------------------------------------- Analytics
// GET /companies/:id/projects/:id/analytics. The pipeline is optional
// infrastructure: a 503 means it couldn't be reached, which is NOT the same as
// an app with no traffic (that answers 200 with zeroes).
export type AnalyticsRange = "24h" | "7d" | "30d" | "90d" | "all";

export interface TrafficSeriesPoint {
  bucketStart: string;
  requests: number;
  errors: number;
}

export interface ResourceSeriesPoint {
  bucketStart: string;
  avgCpuPercent: number;
  maxCpuPercent: number;
  avgMemoryMb: number;
  maxMemoryMb: number;
}

export interface ProjectAnalytics {
  traffic: {
    range: AnalyticsRange;
    totalRequests: number;
    statusBreakdown: { "2xx": number; "3xx": number; "4xx": number; "5xx": number };
    // Both null when nothing was served in the range.
    latencyMs: { p50: number | null; p95: number | null };
    topPaths: { path: string; requests: number }[];
    series: TrafficSeriesPoint[];
  };
  resourceUsage: {
    range: AnalyticsRange;
    // null if never sampled — e.g. the app isn't running.
    current: { cpuPercent: number; memoryMb: number; sampledAt: string } | null;
    series: ResourceSeriesPoint[];
  };
}

/** GET /apps/:slug/logs — recent tail of the app's most recent allocation.
 *  App-level and non-streaming: there is one current allocation, so these are
 *  the running app's logs rather than any particular deploy's build output.
 *  `available` is false before anything has ever been allocated. */
// What the deploy service knows about the app's container: its last exit
// and what Nomad saw happen to it. Present on runtime replies.
export interface AppLogsTask {
  state: "pending" | "running" | "dead" | null;
  failed: boolean;
  restarts: number;
  exitCode: number | null;
  oomKilled: boolean;
  events: { at: string | null; type: string | null; message: string | null }[];
}

export type AppLogs =
  | {
      available: true;
      // "runtime": the app's own output. "build": the latest build's output
      // (shown for a failed build, or when asked for with source=build).
      source?: "runtime" | "build";
      allocId?: string;
      stream: LogStream | "combined";
      logs: string;
      // The output is from the container before the newest one (which has
      // printed nothing yet) — typically the one that crashed.
      fromEarlierContainer?: boolean;
      otherStreamHasOutput?: boolean;
      task?: AppLogsTask | null;
      // Why there is no runtime output, when the build log is shown instead.
      runtime?: { available: false; reason: string; task?: AppLogsTask };
      next?: string;
    }
  | { available: false; reason: string; source?: "runtime" | "build"; task?: AppLogsTask | null };

export type LogStream = "stdout" | "stderr";
// What the logs sheet asks for: one of the app's two streams, or the build.
export type LogView = LogStream | "build";

// ------------------------------------------------------------------ Showcase
// hostnsoft-api docs/showcase.md. Two places an app is shown: the PUBLIC
// gallery at /showcase, and EVENT pages at /showcase/<slug> (anyone's apps).
// No approval — everything is live at once.

export type ShowcaseType = "public" | "event";

export interface ShowcaseCollectionCounts {
  total: number;
  // Approved and not hidden by the organiser — what the public page actually shows.
  publicCount: number;
  // Awaiting the organiser's review. Always 0 on the public page.
  pending: number;
}

// An event listing's review state. Public-page placements are always approved.
export type ShowcaseListingStatus = "pending" | "approved" | "rejected";

// The owner's view of a page it owns.
export interface ShowcaseCollection {
  id: string;
  slug: string;
  title: string;
  intro: string | null;
  type: ShowcaseType;
  companyId: string;
  createdBy: string;
  // Handed to participants; submitting with it skips review. Absent on the public page.
  submitCode?: string;
  // On: every app goes on the page at once. Off: the organiser reviews unless
  // the app was sent with the code. Absent on the public page.
  autoApprove?: boolean;
  // Organiser-supplied HTML shown on an event page above its apps. Only the
  // single-page reads (create, detail, edit) carry it; lists leave it out.
  customHtml?: string | null;
  createdAt: string;
  updatedAt: string;
  counts: ShowcaseCollectionCounts;
}

// Public shape of a page; also what the submit form's picker lists.
export interface ShowcasePage {
  slug: string;
  title: string;
  intro: string | null;
  type: ShowcaseType;
  // Events only: apps go on at once, no code needed.
  autoApprove?: boolean;
  projectCount: number;
  createdAt: string;
}

// One deployed app listed under one collection.
export interface ShowcaseListing {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string | null;
  story: string | null;
  // Derived from the Project at listing time, never typed.
  appUrl: string;
  screenshotUrl: string | null;
  videoUrl: string | null;
  creatorName: string;
  creatorProfile: string | null;
  // "Contact Dev" recipient, shown in the owner's console only.
  contactEmail: string | null;
  builtWith: string | null;
  category: string | null;
  tags: string[];
  // Creator-supplied HTML for the app details page, and the spec it was built from.
  customHtml: string | null;
  prd: string | null;
  featured: boolean;
  createdAt: string;
  collection: { slug: string; title: string; type: ShowcaseType };
  collectionId: string;
  // The deployed app and the company/member who listed it.
  projectId: string;
  companyId: string;
  submittedBy: string;
  // The organiser's switch: hidden from the public page.
  isPrivate: boolean;
  status: ShowcaseListingStatus;
  rejectionReason: string | null;
  updatedAt: string;
}

export interface ShowcaseCollectionDetail extends ShowcaseCollection {
  projects: ShowcaseListing[];
}

// What a member sends to list one of their company's apps.
export interface ShowcaseSubmissionInput {
  collectionSlug: string;
  // The event's submit code, if the person has one. Wrong code = pending, not an error.
  code?: string;
  projectId: string;
  name: string;
  tagline: string;
  description?: string;
  story?: string;
  creatorName: string;
  creatorProfile?: string;
  contactEmail?: string;
  builtWith?: string;
  category?: string;
  tags?: string[];
  videoUrl?: string;
  screenshotUrl?: string;
  customHtml?: string;
  prd?: string;
}

// Admin views.
export interface AdminShowcaseCollection extends ShowcaseCollection {
  companyName?: string;
}

export interface AdminShowcaseCollectionPage {
  items: AdminShowcaseCollection[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminShowcaseListing extends ShowcaseListing {
  submitterCompany: { id: string; name?: string };
  ownerCompany: { id: string; name?: string };
}

export interface AdminShowcaseListingPage {
  items: AdminShowcaseListing[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// ---- Coupons (docs/billing.md "Coupons" in hostnsoft-api) -----------------

export type CouponFrequency = "once" | "recurring" | "forever";

export type CouponBlocker =
  | "terminated"
  | "expired"
  | "already_applied"
  | "already_used"
  | "pending_free_downgrade"
  | "not_reusable"
  | "plan_overlap"
  | "currency_mismatch"
  | "other";

export type CouponWarning = "plan_mismatch" | "currency_mismatch";

export interface CouponSummary {
  code: string;
  name: string;
  description: string | null;
  type: "fixed_amount" | "percentage";
  amountCents: number | null;
  currency: string | null;
  percentageRate: string | null;
  frequency: CouponFrequency;
  frequencyDuration: number | null;
  expiresAt: string | null;
  // null = applies to every plan.
  planCodes: string[] | null;
  reusable: boolean;
}

// GET /companies/:id/billing/coupons/:code — nothing is applied by a check.
export interface CouponCheck {
  coupon: CouponSummary;
  applicable: boolean;
  blockers: CouponBlocker[];
  warnings: CouponWarning[];
  // The coupon waives the card on upgrade (decided server-side from the
  // coupon table; this flag only lets the UI skip the add-card step).
  skipPaymentMethod: boolean;
}

// GET /companies/:id/billing/coupons — active applied coupons.
export interface AppliedCoupon {
  code: string;
  name: string;
  amountCents: number | null;
  amountCentsRemaining: number | null;
  currency: string | null;
  percentageRate: string | null;
  frequency: CouponFrequency;
  frequencyDuration: number | null;
  frequencyDurationRemaining: number | null;
  expiresAt: string | null;
  appliedAt: string;
}

// ---- Refer & earn (hostnsoft-api docs/referrals.md) ----
// Money is in whole currency units (dollars), as the referral service keeps it.

export type ReferredStatus = "signed_up" | "paying" | "ended";

export interface MyReferral {
  /** The referral service is connected on this environment. */
  available: boolean;
  /** The program is taking new links (an admin can pause it). */
  open: boolean;
  joined: boolean;
  windowMonths: number;
  percent: number | null;
  link: string | null;
  counts: { clicks: number | null; signedUp: number; paying: number };
  money: { currency: string; earned: number; waiting: number; paidOut: number } | null;
  people: { label: string; joinedAt: string; status: ReferredStatus }[];
  earnings: { date: string | null; product: string | null; amount: number; commission: number; currency: string }[];
  payouts: { date: string | null; amount: number; currency: string; status: string }[];
  /** Where they get paid — masked; the full account number never comes back. */
  payoutMethod: MaskedPayoutMethod | null;
  /** Some live numbers couldn't be read; what is shown is still right. */
  partial: boolean;
}

export type MaskedPayoutMethod =
  | { method: "bank"; accountName: string; bankName: string; last4: string; ifsc: string }
  | { method: "paypal"; email: string };

/** What the person types; sent once to the API, which passes it to the referral service. */
export type PayoutMethodInput =
  | { method: "bank"; accountName: string; accountNumber: string; ifsc: string; bankName: string }
  | { method: "paypal"; email: string };

/** Admin view: full details, for the person paying them. */
export interface AdminOwedSharer extends AdminReferralSharer {
  payoutMethod: PayoutMethodInput | null;
}

export interface AdminPayout {
  id: string;
  name: string;
  email: string | null;
  amount: number;
  currency: string;
  status: string;
  reference: string | null;
  date: string | null;
}

export interface ReferralGroup {
  id: number;
  name: string;
  isDefault: boolean;
  percent: number | null;
}

export interface AdminReferralOverview {
  available: boolean;
  settings: { enabled: boolean; windowMonths: number; defaultGroupId: number | null };
  groups: ReferralGroup[];
  totals: { clicks: number | null; sharers: number | null; signedUp: number; paying: number; earned: number | null };
  problems: number;
  partial: boolean;
}

export interface AdminReferralSharer {
  affiliateId: number;
  name: string;
  email: string | null;
  referralCode: string | null;
  groupId: number | null;
  earned: number;
  waiting: number;
  currency: string;
  signedUp: number;
  paying: number;
}

export interface AdminReferredWorkspace {
  companyId: string;
  email: string;
  referralCode: string;
  status: ReferredStatus | "pending" | "failed" | "rejected";
  joinedAt: string;
  windowEndsAt: string | null;
  paidTotal: number;
}

export interface AdminReferralProblem {
  kind: "signup" | "payment";
  id: string;
  companyId: string;
  detail: string;
  error: string | null;
  at: string;
}

// Crash alerts (hostnsoft-api docs/crash-alerts.md). A webhook or M91
// channel's URL is never returned: label is its host or the M91 channel name.
export type AlertChannelType = "email" | "webhook" | "m91";
export interface AlertChannel {
  id: string;
  type: AlertChannelType;
  label: string;
  format: "json" | "slack" | "discord" | null;
  enabled: boolean;
  disabledReason: string | null;
  lastDeliveryAt: string | null;
  lastError: string | null;
  createdAt: string;
}
export interface AlertSettings {
  enabled: boolean;
  warnings: boolean;
  mutedUntil: string | null;
  owner: { email: string | null };
  channels: AlertChannel[];
  canEdit: boolean;
}
export type IncidentKind = "down" | "crash_loop" | "oom" | "wake_failed";
export interface Incident {
  id: string;
  kind: IncidentKind;
  status: "open" | "resolved";
  cause: "app" | "platform" | null;
  reason: string | null;
  openedAt: string;
  resolvedAt: string | null;
  resolution: "recovered" | "stopped" | "expired" | "notice" | null;
  crashCount: number;
  exitCode: number | null;
  oomKilled: boolean;
  ackedBy: string | null;
  ackedAt: string | null;
}

// ---- Admin coupons (GET/POST /admin/coupons in hostnsoft-api) -------------
// One redeemable code: its coupon-table row plus the Lago coupon behind it
// (null when Lago has no coupon with that code — a broken row).
export interface AdminCoupon {
  code: string;
  lagoCode: string;
  isSingleUse: boolean;
  isUsed: boolean;
  internal: boolean;
  skipPaymentMethod: boolean;
  lago: {
    name: string;
    couponType: "fixed_amount" | "percentage";
    amountCents: number | null;
    amountCurrency: string | null;
    percentageRate: string | null;
    frequency: CouponFrequency;
    frequencyDuration: number | null;
    reusable: boolean;
    planCodes: string[];
    expirationAt: string | null;
    terminatedAt: string | null;
  } | null;
}

export interface AdminCreateCouponInput {
  code: string;
  original_coupon?: string;
  name?: string;
  description?: string;
  coupon_type?: "fixed_amount" | "percentage";
  amount_cents?: number;
  amount_currency?: string;
  percentage_rate?: number;
  frequency: CouponFrequency;
  frequency_duration?: number;
  expiration_at?: string;
  plan_codes?: string[];
  reusable?: boolean;
  is_single_use: boolean;
  internal_coupon: boolean;
  skip_payment_method: boolean;
}

// ---------------------------------------------------------------- Files
// GET /companies/:c/projects/:p/storage — one app's file storage usage.
export interface StorageUsage {
  used: number;
  quota: number;
  workspaceUsed: number;
  workspaceQuota: number;
  maxFileBytes: number;
}

// One uploaded file. `url` is the public link.
export interface StoredFile {
  id: string;
  filename: string;
  sizeBytes: number;
  contentType: string;
  url: string;
  createdBy: string;
  createdAt: string;
}

// GET /companies/:c/storage — the workspace's total.
export interface WorkspaceStorage {
  used: number;
  quota: number;
}
