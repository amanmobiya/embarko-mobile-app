import { buildBatch, buildEvent, randomId } from './batch';

const now = new Date('2026-11-28T10:00:00Z');

describe('analytics events', () => {
  it('carry who did it, the platform, and when', () => {
    const e = buildEvent(
      'prompt_copied',
      { where: 'home' },
      { distinctId: 'u1', workspaceId: null },
      { platform: 'ios' },
      now,
    );
    expect(e).toEqual({
      event: 'prompt_copied',
      properties: { platform: 'ios', where: 'home', distinct_id: 'u1' },
      timestamp: '2026-11-28T10:00:00.000Z',
    });
  });

  it('belong to the open workspace', () => {
    const e = buildEvent('app_opened', undefined, { distinctId: 'u1', workspaceId: 'w9' }, {}, now);
    expect(e.properties.$groups).toEqual({ workspace: 'w9' });
  });

  it('go out as one batch under the project key', () => {
    const e = buildEvent('x', undefined, { distinctId: 'u1', workspaceId: null }, {}, now);
    expect(buildBatch('phc_key', [e, e])).toEqual({ api_key: 'phc_key', batch: [e, e] });
  });

  it('give a phone nobody signed in on a random id', () => {
    expect(randomId()).toMatch(/^[0-9a-f]{32}$/);
    expect(randomId()).not.toBe(randomId());
  });
});
