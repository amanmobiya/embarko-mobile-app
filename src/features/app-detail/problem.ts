import type { AppProblemKind } from '@/shared/deployPrompt';
import type { Incident, Project, Schedule } from '@/shared/types';

/**
 * What is wrong with an app that needs attention, in one sentence. Ported
 * from the web panel: hostnsoft app/components/console/AppProblem.tsx.
 *
 * The first sentence comes from what the app's row already says, so it is on
 * screen at once. The cause (a crash reason, a job's last error) is one more
 * read, made only for an app that needs attention.
 */
export type Problem = {
  kind: AppProblemKind;
  /** The sentence on screen. */
  line: string;
  /** The cause, as the API gave it. */
  detail: string | null;
  /** False when it is Embarko's own problem: nothing for the AI to fix. */
  fixable: boolean;
  schedule: { id: string; label: string } | null;
};

const CRASH_LINE: Record<Incident['kind'], string> = {
  down: 'It went down.',
  crash_loop: 'It keeps crashing.',
  oom: 'It ran out of memory.',
  wake_failed: 'It didn’t start for a visitor.',
};

/** The sentence the prompt opens with, from the line on screen. */
export const promptProblem = (line: string) =>
  line.replace(/\.$/, '').replace(/^(It|A|The) /, (w) => w.toLowerCase());

export function problemFromRow(p: Project): Problem {
  if (p.pausedAt) {
    return {
      kind: 'paused',
      line: 'Embarko paused it because it kept failing.',
      detail: p.pausedReason || null,
      fixable: true,
      schedule: null,
    };
  }
  if (p.health === 'crashed') {
    return {
      kind: 'crash',
      line: 'It stopped working.',
      detail: null,
      fixable: true,
      schedule: null,
    };
  }
  const failing = p.schedules?.failing ?? 0;
  if (failing > 0) {
    return {
      kind: 'job',
      line: failing > 1 ? `${failing} scheduled jobs are failing.` : 'A scheduled job is failing.',
      detail: null,
      fixable: true,
      schedule: null,
    };
  }
  return {
    kind: 'unknown',
    line: 'Something’s wrong.',
    detail: null,
    fixable: true,
    schedule: null,
  };
}

/** A crash or an unknown problem, once its incidents are read. */
export function withIncidents(base: Problem, incidents: Incident[]): Problem {
  const open = incidents.find((i) => i.status === 'open');
  if (!open) return base;
  if (open.cause === 'platform') {
    return {
      ...base,
      line: 'A problem on Embarko’s side, not your app. We’re on it.',
      detail: null,
      fixable: false,
    };
  }
  // A kind the app does not know yet keeps the row's own line.
  return { ...base, kind: 'crash', line: CRASH_LINE[open.kind] ?? base.line, detail: open.reason };
}

/** A failing job, once the app's jobs are read. */
export function withSchedules(base: Problem, schedules: Schedule[]): Problem {
  const failing = schedules.filter((s) => s.failing);
  const s = failing[0];
  if (!s) return base;
  const label = s.name || `GET ${s.path}`;
  const error = [s.lastRun?.error, s.lastRun?.httpStatus ? `HTTP ${s.lastRun.httpStatus}` : null]
    .filter(Boolean)
    .join(' · ');
  return {
    ...base,
    line:
      failing.length > 1
        ? `${failing.length} scheduled jobs are failing, “${label}” first.`
        : `The scheduled job “${label}” is failing.`,
    detail: error || null,
    schedule: { id: s.id, label },
  };
}
