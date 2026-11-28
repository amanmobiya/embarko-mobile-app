/**
 * Whether an app is up, in the three words the product uses. Ported from the
 * web panel: hostnsoft app/components/console/HealthPill.tsx and appRows.tsx
 * (commit 74cb371). The one place the app turns the API's health values into
 * words; no screen works a status out for itself.
 *
 * The health values the API reports are an infrastructure vocabulary
 * ("crashed", "not_deployed", "stopped"). Collapsing them to Live / Not
 * online / Needs attention is deliberate: the panel says whether the app is
 * serving and whether anyone needs to act.
 */
import type { Project, ProjectHealth } from './types';

export type AppTone = 'live' | 'offline' | 'attention';
export type AppState = { label: string; tone: AppTone };

const TONES: Record<ProjectHealth, AppState> = {
  running: { label: 'Live', tone: 'live' },
  // A deploy in flight resolves on its own, so it gets motion, not a colour.
  starting: { label: 'Starting', tone: 'offline' },
  crashed: { label: 'Needs attention', tone: 'attention' },
  stopped: { label: 'Not online', tone: 'offline' },
  // Asleep is a hosting detail: the app wakes in seconds on its next visit.
  asleep: { label: 'Live', tone: 'live' },
  not_deployed: { label: 'Not online', tone: 'offline' },
  // We failed to reach the health service, which says nothing about the app.
  unknown: { label: 'Unknown', tone: 'offline' },
  in_trash: { label: 'In Trash', tone: 'offline' },
};

export function appState(
  health: ProjectHealth,
  deploying = false,
  failingJobs = 0,
  paused = false,
): AppState {
  if (deploying) return { label: 'Deploying', tone: 'offline' };
  // Paused by Embarko (it kept failing): someone has to act.
  if (paused) return { label: 'Needs attention', tone: 'attention' };
  if (failingJobs > 0 && (health === 'running' || health === 'asleep')) {
    return { label: 'Needs attention', tone: 'attention' };
  }
  return TONES[health] ?? TONES.unknown;
}

export function stateOf(p: Project): AppState {
  return appState(p.health, p.status === 'in_progress', p.schedules?.failing, !!p.pausedAt);
}

/** Building or starting: the state is about to change by itself. */
export const isDeploying = (p: Project) => p.status === 'in_progress' || p.health === 'starting';

/** True when the app itself can be shown in the panel. */
export function showsLive(p: Project): boolean {
  return !p.isLocked && !isDeploying(p) && stateOf(p).tone === 'live';
}

/**
 * How the app can be opened: filled when Live, outline when it needs
 * attention but still serves (a failing job), or not at all. Never an open
 * button beside a state that says it isn't up (hostnsoft CLAUDE.md §7).
 */
export function openStyle(p: Project): 'primary' | 'outline' | null {
  if (isDeploying(p)) return null;
  const tone = stateOf(p).tone;
  if (tone === 'live') return 'primary';
  if (tone === 'attention' && !p.pausedAt && (p.health === 'running' || p.health === 'asleep')) {
    return 'outline';
  }
  return null;
}
