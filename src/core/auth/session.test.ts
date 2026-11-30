/**
 * The session's rules, with the phone's storage and the network faked:
 * what the app opens on, what ends a session, and what logging out calls.
 */

// Analytics is its own concern, with the phone's own code behind it: here it
// only needs to be told who signed in and that they signed out.
const mockIdentify = jest.fn();
const mockReset = jest.fn();
jest.mock('@/core/analytics/posthog', () => ({
  identify: (id: string) => mockIdentify(id),
  group: jest.fn(),
  resetAnalytics: () => mockReset(),
  capture: jest.fn(),
}));

const mockKeychain = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 1,
  getItem: (k: string) => mockKeychain.get(k) ?? null,
  setItem: (k: string, v: string) => void mockKeychain.set(k, v),
  deleteItemAsync: async (k: string) => void mockKeychain.delete(k),
}));

const mockDisk = new Map<string, string>();
jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: (k: string) => mockDisk.get(k),
    set: (k: string, v: string) => void mockDisk.set(k, v),
    remove: (k: string) => mockDisk.delete(k),
    clearAll: () => mockDisk.clear(),
  }),
}));

type Call = { url: string; method: string; token: string | undefined; body: unknown };
let calls: Call[] = [];
let respond: (call: Call) => { status: number; body?: unknown } | 'network-down';

function installFetch() {
  globalThis.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const call: Call = {
      url: String(url),
      method: init?.method ?? 'GET',
      token: headers.proxy_auth_token,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    };
    calls.push(call);
    const r = respond(call);
    if (r === 'network-down') throw new TypeError('Network request failed');
    return {
      status: r.status,
      ok: r.status >= 200 && r.status < 300,
      text: async () => (r.body === undefined ? '' : JSON.stringify(r.body)),
    } as Response;
  }) as unknown as typeof fetch;
}

const API = 'https://ship.embarko.ai/api';
const ME = { id: 1, email: 'a@acme.test', name: 'Asha', c_companies: [{ id: 10, name: 'Acme' }] };
const REMEMBERED = {
  id: '1',
  email: 'a@acme.test',
  name: 'Asha',
  avatarUrl: null,
  companies: [
    { companyId: '10', companyName: 'Acme' },
    { companyId: '11', companyName: 'Side' },
  ],
};

/** A fresh copy of the session and the API client it configured. */
function loadBoth() {
  let session!: typeof import('./session');
  let client!: typeof import('@/core/api/client');
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    session = require('./session');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    client = require('@/core/api/client');
  });
  return { session: session.useSession, api: client.api };
}

const load = () => loadBoth().session;

const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  mockKeychain.clear();
  mockDisk.clear();
  calls = [];
  mockIdentify.mockClear();
  mockReset.mockClear();
  respond = () => ({ status: 200, body: ME });
  installFetch();
});

describe('boot', () => {
  it('is signed out with no token, and asks the API nothing', () => {
    const session = load();
    session.getState().boot();
    expect(session.getState().status).toBe('anon');
    expect(calls).toHaveLength(0);
  });

  it('opens at once on who was remembered, on the workspace open last time', async () => {
    mockKeychain.set('embarko.token', 'tok');
    mockDisk.set('session.me', JSON.stringify(REMEMBERED));
    mockDisk.set('session.activeWorkspace', '11');
    respond = () => 'network-down';
    const session = load();
    session.getState().boot();
    expect(session.getState().status).toBe('authed');
    expect(session.getState().activeCompanyId).toBe('11');
    await settle();
    // No answer from the API says nothing about who is signed in: stay.
    expect(session.getState().status).toBe('authed');
    expect(mockKeychain.get('embarko.token')).toBe('tok');
  });

  it('sends the token as the proxy_auth_token header, straight to the API', async () => {
    mockKeychain.set('embarko.token', 'tok');
    const session = load();
    session.getState().boot();
    await settle();
    expect(calls[0]).toMatchObject({ url: `${API}/auth/me`, method: 'GET', token: 'tok' });
    expect(session.getState().me?.companies).toEqual([{ companyId: '10', companyName: 'Acme' }]);
  });

  it('ends the session when the API refuses the token, and wipes the phone', async () => {
    mockKeychain.set('embarko.token', 'dead');
    mockDisk.set('session.me', JSON.stringify(REMEMBERED));
    respond = () => ({ status: 401, body: { error: 'Authentication failed' } });
    const session = load();
    session.getState().boot();
    await settle();
    expect(session.getState().status).toBe('anon');
    expect(mockKeychain.has('embarko.token')).toBe(false);
    expect(mockDisk.size).toBe(0);
  });

  it('says it cannot reach Embarko when there is a token but nobody remembered', async () => {
    mockKeychain.set('embarko.token', 'tok');
    respond = () => 'network-down';
    const session = load();
    session.getState().boot();
    expect(session.getState().status).toBe('loading');
    await settle();
    expect(session.getState().status).toBe('unreachable');
    expect(mockKeychain.get('embarko.token')).toBe('tok');
  });
});

describe('signInWithToken', () => {
  it('exchanges the token, asks who it is, then stores it', async () => {
    const session = load();
    await session.getState().signInWithToken('fresh');
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      `POST ${API}/auth/msg91/exchange`,
      `GET ${API}/auth/me`,
    ]);
    expect(calls[0].body).toEqual({ token: 'fresh' });
    expect(calls[1].token).toBe('fresh');
    expect(session.getState().status).toBe('authed');
    expect(mockKeychain.get('embarko.token')).toBe('fresh');
    expect(mockIdentify).toHaveBeenCalledWith('1');
  });

  it('stores nothing and says why when the token is refused', async () => {
    respond = () => ({ status: 401, body: { error: 'Authentication failed' } });
    const session = load();
    await session.getState().signInWithToken('bad');
    expect(session.getState().status).toBe('anon');
    expect(session.getState().authError).toBe(
      'That sign-in couldn’t be verified. Please try again.',
    );
    expect(mockKeychain.has('embarko.token')).toBe(false);
  });
});

describe('setActiveWorkspace', () => {
  it('switches at once, remembers it, and tells the API', async () => {
    mockKeychain.set('embarko.token', 'tok');
    mockDisk.set('session.me', JSON.stringify(REMEMBERED));
    const session = load();
    session.getState().boot();
    await settle();
    calls = [];
    respond = () => ({ status: 200, body: {} });
    session.getState().setActiveWorkspace('11');
    expect(session.getState().activeCompanyId).toBe('11');
    expect(mockDisk.get('session.activeWorkspace')).toBe('11');
    await settle();
    expect(calls[0]).toMatchObject({
      url: `${API}/auth/switch-company`,
      method: 'POST',
      body: { companyId: '11' },
    });
  });
});

describe('signOut', () => {
  it('logs out of the API and of MSG91, then wipes the phone', async () => {
    mockKeychain.set('embarko.token', 'tok');
    mockDisk.set('session.me', JSON.stringify(REMEMBERED));
    const session = load();
    session.getState().boot();
    await settle();
    calls = [];
    await session.getState().signOut();
    expect(calls.map((c) => `${c.method} ${c.url} ${c.token}`)).toEqual([
      `POST ${API}/auth/logout tok`,
      'DELETE https://routes.msg91.com/api/c/logout tok',
    ]);
    expect(session.getState().status).toBe('anon');
    expect(mockKeychain.has('embarko.token')).toBe(false);
    expect(mockDisk.size).toBe(0);
    // The next person on this phone is someone else.
    expect(mockReset).toHaveBeenCalled();
  });

  it('still wipes the phone when both calls fail', async () => {
    mockKeychain.set('embarko.token', 'tok');
    mockDisk.set('session.me', JSON.stringify(REMEMBERED));
    const session = load();
    session.getState().boot();
    await settle();
    respond = () => 'network-down';
    await session.getState().signOut();
    expect(session.getState().status).toBe('anon');
    expect(mockKeychain.has('embarko.token')).toBe(false);
  });
});

describe('a 401 from any call', () => {
  function signedIn() {
    mockKeychain.set('embarko.token', 'tok');
    mockDisk.set('session.me', JSON.stringify(REMEMBERED));
    const both = loadBoth();
    both.session.getState().boot();
    return both;
  }

  it('is confirmed with /auth/me, and the person stays when that still knows them', async () => {
    const { session, api } = signedIn();
    await settle();
    calls = [];
    // A lock's wrong password is a 401 too: an answer, not a dead session.
    respond = (c) =>
      c.url.endsWith('/auth/me') ? { status: 200, body: ME } : { status: 401, body: {} };
    await expect(api('/companies/10/projects')).rejects.toMatchObject({ status: 401 });
    await settle();
    expect(calls.map((c) => c.url)).toEqual([`${API}/companies/10/projects`, `${API}/auth/me`]);
    expect(session.getState().status).toBe('authed');
  });

  it('signs out when /auth/me is refused as well', async () => {
    const { session, api } = signedIn();
    await settle();
    respond = () => ({ status: 401, body: {} });
    await expect(api('/companies/10/projects')).rejects.toMatchObject({ status: 401 });
    await settle();
    expect(session.getState().status).toBe('anon');
    expect(mockKeychain.has('embarko.token')).toBe(false);
  });
});
