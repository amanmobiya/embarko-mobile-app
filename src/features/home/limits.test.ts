import type { DeployLimit } from '@/shared/types';

import { appLimitLine, deployLimitLine } from './limits';

const limit = (over: Partial<DeployLimit>): DeployLimit =>
  ({
    plan: 'free',
    limit: 5,
    used: 5,
    reached: true,
    canUpgrade: true,
    period: 'day',
    resetsAt: null,
    ...over,
  }) as DeployLimit;

describe('limit notices', () => {
  it('say nothing until a limit is reached', () => {
    expect(deployLimitLine(limit({ reached: false }), 'Shop', 'app')).toBeNull();
    expect(deployLimitLine(undefined, 'Shop', 'app')).toBeNull();
    expect(appLimitLine({ limit: 5, used: 2, reached: false, canUpgrade: true })).toBeNull();
  });

  it('say the fact for one app, and for the whole workspace', () => {
    expect(deployLimitLine(limit({}), 'Shop', 'app')).toEqual({
      title: 'Shop has used today’s deploys',
      detail: '(5 of 5).',
    });
    expect(deployLimitLine(limit({}), 'Acme', 'workspace')?.title).toBe(
      'Acme has used today’s deploys across all its apps',
    );
  });

  it('never offer to upgrade, even when a higher plan exists', () => {
    const texts = [
      deployLimitLine(limit({ canUpgrade: true }), 'Shop', 'app'),
      appLimitLine({ limit: 1, used: 1, reached: true, canUpgrade: true }),
    ].map((t) => JSON.stringify(t));
    for (const text of texts) expect(text).not.toMatch(/upgrade|plan|pay|buy/i);
  });
});
