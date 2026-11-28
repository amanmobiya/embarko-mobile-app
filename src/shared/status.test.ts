import { appState, isDeploying, openStyle, showsLive, stateOf } from './status';
import type { Project } from './types';

const app = (over: Partial<Project>): Project =>
  ({ health: 'running', status: 'success', isLocked: false, ...over }) as Project;

describe('appState', () => {
  it('says Live for a running app, and for one that is only asleep', () => {
    expect(appState('running')).toEqual({ label: 'Live', tone: 'live' });
    expect(appState('asleep')).toEqual({ label: 'Live', tone: 'live' });
  });

  it('says Not online for stopped and never deployed', () => {
    expect(appState('stopped').label).toBe('Not online');
    expect(appState('not_deployed').label).toBe('Not online');
  });

  it('says Needs attention for a crash, a pause, or a failing job on a running app', () => {
    expect(appState('crashed').tone).toBe('attention');
    expect(appState('stopped', false, 0, true).label).toBe('Needs attention');
    expect(appState('running', false, 2).label).toBe('Needs attention');
    // A failing job on an app that is off is not the news: the app is off.
    expect(appState('stopped', false, 2).label).toBe('Not online');
  });

  it('says Deploying while a deploy runs, whatever the health', () => {
    expect(appState('crashed', true).label).toBe('Deploying');
  });

  it('never claims an app is down when health is unknown', () => {
    expect(appState('unknown')).toEqual({ label: 'Unknown', tone: 'offline' });
  });
});

describe('one state, one action', () => {
  it('offers Open app only for an app that serves', () => {
    expect(openStyle(app({}))).toBe('primary');
    expect(openStyle(app({ health: 'stopped' }))).toBeNull();
    expect(openStyle(app({ health: 'crashed' }))).toBeNull();
    expect(openStyle(app({ status: 'in_progress' }))).toBeNull();
  });

  it('offers it as secondary when a job is failing but the app still serves', () => {
    expect(openStyle(app({ schedules: { count: 1, failing: 1 } }))).toBe('outline');
  });

  it('does not offer it for a paused app', () => {
    expect(openStyle(app({ pausedAt: '2026-11-01T00:00:00Z' }))).toBeNull();
  });

  it('shows the live app only when it is Live, settled and Public', () => {
    expect(showsLive(app({}))).toBe(true);
    expect(showsLive(app({ isLocked: true }))).toBe(false);
    expect(showsLive(app({ health: 'starting' }))).toBe(false);
  });

  it('reads deploying from the project', () => {
    expect(isDeploying(app({ status: 'in_progress' }))).toBe(true);
    expect(stateOf(app({ status: 'in_progress' })).label).toBe('Deploying');
  });
});
