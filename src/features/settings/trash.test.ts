import { inDays } from './trash';

describe('inDays', () => {
  const now = Date.parse('2026-11-28T12:00:00Z');
  it('says when an app in the Trash is deleted for good', () => {
    expect(inDays('2026-12-10T12:00:00Z', now)).toBe('in 12 days');
    expect(inDays('2026-11-29T10:00:00Z', now)).toBe('tomorrow');
    expect(inDays('2026-11-28T09:00:00Z', now)).toBe('today');
  });
});
