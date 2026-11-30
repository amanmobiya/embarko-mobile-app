import type { BillingStatus } from '@/shared/types';

import { currentPlan, planFamily, planIncludes } from './plans';

describe('plans', () => {
  it('finds a plan’s tier whatever its billing period', () => {
    expect(planFamily({ code: 'embarko_team_annual', name: 'Team' })).toBe('team');
    expect(planFamily({ code: 'embarko_creator', name: 'Creator' })).toBe('creator');
    expect(planFamily({ code: 'embarko_free', name: 'Free' })).toBe('free');
    expect(planFamily({ code: 'custom_x', name: 'Enterprise' })).toBeNull();
  });

  it('says what a known plan includes, and nothing for an unknown one', () => {
    expect(planIncludes({ code: 'embarko_team', name: 'Team' })?.features).toContain(
      '50 GB of files',
    );
    expect(planIncludes({ code: 'custom_x', name: 'Enterprise' })).toBeNull();
  });

  it('never carries words that sell a plan', () => {
    for (const code of ['embarko_free', 'embarko_creator', 'embarko_team']) {
      const text = JSON.stringify(planIncludes({ code, name: code }));
      expect(text).not.toMatch(/choose|upgrade|buy|subscribe|start free|\$/i);
    }
  });

  it('reads the plan in force and a scheduled change', () => {
    const status = {
      subscriptions: [
        { status: 'pending', plan_code: 'embarko_free' },
        { status: 'active', plan_code: 'embarko_team' },
      ],
    } as BillingStatus;
    expect(currentPlan(status).active?.plan_code).toBe('embarko_team');
    expect(currentPlan(status).pending?.plan_code).toBe('embarko_free');
    expect(currentPlan({ subscriptions: [] })).toEqual({ active: null, pending: null });
    expect(currentPlan(undefined).active).toBeNull();
  });
});
