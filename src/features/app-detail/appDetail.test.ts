import type { AppAccessList, Incident, Project, Schedule } from '@/shared/types';

import { accessSummary, grantsKeepingOthers, openModeOf, whoCanOpen } from './access';
import { staysInApp } from './navigation';
import { problemFromRow, promptProblem, withIncidents, withSchedules } from './problem';

const list = (people: number, canAdd = 0, complete = true) =>
  ({
    people: Array.from({ length: people }, (_, i) => ({ userId: `u${i}` })),
    canAdd: Array.from({ length: canAdd }, (_, i) => ({ userId: `c${i}` })),
    complete,
  }) as unknown as AppAccessList;

describe('who can open it', () => {
  it('is Public for a public app, whatever the list says', () => {
    expect(accessSummary({ isLocked: false }, list(3, 2))).toBe('Public');
    expect(whoCanOpen({ isLocked: false }, null, 'Acme').mark).toBe('public');
  });

  it('is the workspace when everyone in it can', () => {
    expect(accessSummary({ isLocked: true }, list(4))).toBe('Everyone');
    expect(whoCanOpen({ isLocked: true }, list(4), 'Acme')).toEqual({
      word: 'Acme',
      long: 'Everyone at Acme',
      mark: 'workspace',
    });
  });

  it('is a count when only some members can', () => {
    expect(accessSummary({ isLocked: true }, list(3, 1))).toBe('3 members');
    expect(accessSummary({ isLocked: true }, list(1, 1))).toBe('1 member');
    expect(whoCanOpen({ isLocked: true }, list(3, 1), 'Acme').mark).toBe('people');
  });

  it('says Private, not a guess, before the list arrives', () => {
    expect(whoCanOpen({ isLocked: true }, null, 'Acme').word).toBe('Private');
  });
});

describe('the answer to "Who can open it?"', () => {
  it('is Public for an unlocked app', () => {
    expect(openModeOf({ isLocked: false }, null, false)).toBe('link');
  });

  it('is not guessed for a private app before its list arrives', () => {
    expect(openModeOf({ isLocked: true }, null, false)).toBeNull();
  });

  it('is everyone when no member is missing it, and picked when some are', () => {
    expect(openModeOf({ isLocked: true }, list(4), false)).toBe('everyone');
    expect(openModeOf({ isLocked: true }, list(3, 1), false)).toBe('picked');
    // An incomplete read can't say "everyone".
    expect(openModeOf({ isLocked: true }, list(3, 0, false), false)).toBe('picked');
  });

  it('is picked as soon as the member chooses to pick', () => {
    expect(openModeOf({ isLocked: true }, list(4), true)).toBe('picked');
  });
});

describe('what is wrong', () => {
  const app = (over: Partial<Project>) => ({ health: 'running', ...over }) as Project;

  it('reads the first sentence from the row, with no extra request', () => {
    expect(problemFromRow(app({ pausedAt: 'x', pausedReason: 'kept crashing' }))).toMatchObject({
      kind: 'paused',
      detail: 'kept crashing',
    });
    expect(problemFromRow(app({ health: 'crashed' })).line).toBe('It stopped working.');
    expect(problemFromRow(app({ schedules: { count: 2, failing: 2 } })).line).toBe(
      '2 scheduled jobs are failing.',
    );
  });

  it('names the crash once the incidents are read', () => {
    const base = problemFromRow(app({ health: 'crashed' }));
    const open = { status: 'open', kind: 'oom', cause: 'app', reason: 'exit 137' } as Incident;
    expect(withIncidents(base, [open])).toMatchObject({
      line: 'It ran out of memory.',
      detail: 'exit 137',
      fixable: true,
    });
  });

  it('offers no fix when the problem is Embarko’s own', () => {
    const base = problemFromRow(app({ health: 'crashed' }));
    const open = { status: 'open', kind: 'down', cause: 'platform', reason: null } as Incident;
    expect(withIncidents(base, [open]).fixable).toBe(false);
  });

  it('names the failing job and its last error', () => {
    const base = problemFromRow(app({ schedules: { count: 1, failing: 1 } }));
    const job = {
      id: 's1',
      name: 'Daily report',
      path: '/cron',
      failing: true,
      lastRun: { error: 'timeout', httpStatus: 504 },
    } as unknown as Schedule;
    expect(withSchedules(base, [job])).toMatchObject({
      line: 'The scheduled job “Daily report” is failing.',
      detail: 'timeout · HTTP 504',
      schedule: { id: 's1', label: 'Daily report' },
    });
  });

  it('turns the line into the prompt’s opening words', () => {
    expect(promptProblem('It keeps crashing.')).toBe('it keeps crashing');
    expect(promptProblem('A scheduled job is failing.')).toBe('a scheduled job is failing');
  });
});

describe('what the live app may load', () => {
  const host = 'my-app.embarko.app';

  it('keeps its own pages inside', () => {
    expect(staysInApp({ url: 'https://my-app.embarko.app/orders?x=1' }, host)).toBe(true);
    expect(staysInApp({ url: 'about:blank' }, host)).toBe(true);
  });

  it('sends a link to anywhere else to the browser', () => {
    expect(staysInApp({ url: 'https://accounts.google.com/o/oauth2' }, host)).toBe(false);
    expect(staysInApp({ url: 'https://other.embarko.app/' }, host)).toBe(false);
    expect(staysInApp({ url: 'mailto:a@b.test' }, host)).toBe(false);
  });

  it('leaves what the app embeds alone', () => {
    expect(staysInApp({ url: 'https://www.youtube.com/embed/x', isTopFrame: false }, host)).toBe(
      true,
    );
  });
});

describe('what people type', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { normalizeDomain, SECRET_NAME, suggestSecretName } = require('./domain');

  it('takes a pasted address down to the bare domain', () => {
    expect(normalizeDomain(' https://App.Example.com/pricing ')).toBe('app.example.com');
    expect(normalizeDomain('example.com.')).toBe('example.com');
    expect(normalizeDomain('localhost')).toBe('');
    expect(normalizeDomain('not a domain')).toBe('');
  });

  it('knows a secret name that will not work, and offers one that will', () => {
    expect(SECRET_NAME.test('API_KEY')).toBe(true);
    expect(SECRET_NAME.test('FOO-BAR')).toBe(false);
    expect(suggestSecretName('FOO-BAR')).toBe('FOO_BAR');
    expect(suggestSecretName('9LIVES')).toBe('_9LIVES');
  });
});

describe('limiting someone on every app to chosen apps', () => {
  const apps = [
    { id: 'a', createdBy: 'x' },
    { id: 'b', createdBy: 'u1' },
    { id: 'c', createdBy: 'x' },
  ];

  it('changes this app and keeps every other app as it was', () => {
    expect(grantsKeepingOthers(apps, 'u1', 'a', 'use', 'full')).toEqual([
      { projectId: 'a', level: 'full' },
      { projectId: 'c', level: 'use' },
    ]);
  });

  it('leaves this app out when removing them from it', () => {
    expect(grantsKeepingOthers(apps, 'u1', 'a', 'edit', null)).toEqual([
      { projectId: 'c', level: 'edit' },
    ]);
  });
});

describe('where a preview stands', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { previewState } = require('./previewState');
  const row = (over: object) => ({ status: 'live', shippedAt: null, review: null, ...over });

  it('says what the person needs to know, in a few words', () => {
    expect(previewState(row({ status: 'deploying' })).text).toBe('being updated');
    expect(previewState(row({ status: 'failed' }))).toEqual({
      text: 'its first version didn’t work',
      attention: true,
    });
    expect(previewState(row({ review: { status: 'ready' } }))).toEqual({
      text: 'waiting for a look',
      attention: true,
    });
    expect(previewState(row({})).text).toBe('ready to look at');
  });
});
