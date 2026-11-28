import { HnsError } from '@/core/api/errors';
import { buildPermissions } from '@/core/auth/usePermissions';
import type { MyPermissions } from '@/shared/types';

import { keys } from './keys';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({ getString: () => undefined, set: () => {}, remove: () => true }),
}));
jest.mock('expo-secure-store', () => ({ AFTER_FIRST_UNLOCK: 1, getItem: () => null }));

describe('query keys', () => {
  it('start every workspace read with the workspace, so two never share an answer', () => {
    expect(keys.projects('a')).toEqual(['ws', 'a', 'projects']);
    expect(keys.deployments('a', 'p1')).toEqual(['ws', 'a', 'project', 'p1', 'deployments']);
    expect(keys.projects('a')).not.toEqual(keys.projects('b'));
  });

  it('put everything about an app under that app', () => {
    const app = keys.project('a', 'p1');
    for (const key of [keys.domains('a', 'p1'), keys.envVars('a', 'p1'), keys.files('a', 'p1')]) {
      expect(key.slice(0, app.length)).toEqual([...app]);
    }
  });
});

describe('the query client', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { queryClient } = require('./queryClient') as typeof import('./queryClient');
  const retry = queryClient.getDefaultOptions().queries?.retry as (
    n: number,
    e: unknown,
  ) => boolean;

  it('tries a read once more when the API gave no answer', () => {
    const unreachable = new HnsError('x', 502, undefined, 'unreachable');
    expect(retry(0, unreachable)).toBe(true);
    expect(retry(1, unreachable)).toBe(false);
  });

  it('never repeats a read the API refused', () => {
    for (const status of [401, 403, 404]) expect(retry(0, new HnsError('x', status))).toBe(false);
  });

  it('never repeats a change', () => {
    expect(queryClient.getDefaultOptions().mutations?.retry).toBe(false);
  });
});

describe('what is kept on the phone', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { persistOptions } = require('./persister') as typeof import('./persister');
  const keep = persistOptions.dehydrateOptions?.shouldDehydrateQuery as (q: unknown) => boolean;

  it('is only a successful read that was marked safe to keep', () => {
    expect(keep({ state: { status: 'success' }, meta: { persist: true } })).toBe(true);
    // Environment values, Embarko keys: never marked, so never kept.
    expect(keep({ state: { status: 'success' }, meta: undefined })).toBe(false);
    expect(keep({ state: { status: 'error' }, meta: { persist: true } })).toBe(false);
  });
});

describe('permissions', () => {
  const answer: MyPermissions = {
    companyId: 'a',
    userId: 'u1',
    role: 'member',
    roleIsSet: true,
    access: 'chosen',
    permissions: ['app.view'],
    apps: [{ projectId: 'p1', level: 'use', permissions: ['app.view'] }],
  };

  it('allows everything until the first answer arrives', () => {
    const p = buildPermissions(null, false);
    expect(p.can('members.manage')).toBe(true);
    expect(p.can('app.deploy', 'p1')).toBe(true);
  });

  it('then answers from the workspace list, or the app’s own list', () => {
    const p = buildPermissions(answer, true);
    expect(p.can('app.view')).toBe(true);
    expect(p.can('members.manage')).toBe(false);
    expect(p.can('app.view', 'p1')).toBe(true);
    expect(p.can('app.deploy', 'p1')).toBe(false);
    expect(p.can('app.view', 'unknown')).toBe(false);
    expect(p.levelOf('p1')).toBe('use');
    expect(p.knows('p1')).toBe(true);
    expect(p.knows('new-app')).toBe(false);
  });
});
