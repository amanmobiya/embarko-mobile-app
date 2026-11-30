import type { Member } from '@/shared/types';

import { accessSummary, lockReason, menuValue, parseEmails, rowLabel } from './labels';

const member = (over: Partial<Member>): Member =>
  ({ role: 'member', access: 'use', apps: [], isYou: false, ...over }) as Member;

describe('what a row says', () => {
  it('names an access to every app', () => {
    expect(accessSummary('full', [])).toBe('Can edit all apps');
    expect(accessSummary(null, [])).toBe('Can use all apps');
  });

  it('counts chosen apps, with the level when they share one', () => {
    const two = [
      { projectId: 'a', level: 'edit' as const },
      { projectId: 'b', level: 'edit' as const },
    ];
    expect(accessSummary('chosen', two)).toBe('Can contribute · only 2 apps');
    expect(accessSummary('chosen', [two[0], { projectId: 'b', level: 'use' }])).toBe('only 2 apps');
    expect(accessSummary('chosen', [])).toBe('No apps yet');
  });

  it('does not count apps the person added themselves', () => {
    expect(accessSummary('chosen', [{ projectId: 'a', level: 'full' }], new Set(['a']))).toBe(
      'Only apps they added',
    );
  });

  it('says the role for everyone who is not a Member', () => {
    expect(rowLabel(member({ role: 'owner', access: null }), new Set())).toBe('Owner');
    expect(rowLabel(member({ role: 'billing', access: null }), new Set())).toBe('Billing only');
  });

  it('reads the one choice from role and access', () => {
    expect(menuValue({ role: 'admin', access: null })).toBe('admin');
    expect(menuValue({ role: 'member', access: 'chosen' })).toBe('chosen');
    expect(menuValue({ role: 'member', access: null })).toBe('use');
  });
});

describe('who can be changed', () => {
  it('never yourself', () => {
    expect(lockReason(member({ isYou: true }), true)).toMatch(/your own role/);
  });

  it('Owners and Admins only by an Owner', () => {
    expect(lockReason(member({ role: 'admin' }), false)).toMatch(/Only an Owner/);
    expect(lockReason(member({ role: 'admin' }), true)).toBeNull();
    expect(lockReason(member({}), false)).toBeNull();
  });
});

describe('parseEmails', () => {
  it('takes what people paste and drops repeats', () => {
    expect(parseEmails('Asha@Co.com, <ravi@co.com>;\nasha@co.com  ')).toEqual([
      'asha@co.com',
      'ravi@co.com',
    ]);
    expect(parseEmails('  ')).toEqual([]);
  });
});
