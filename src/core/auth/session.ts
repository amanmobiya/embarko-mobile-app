import { create } from 'zustand';

import { group, identify, resetAnalytics } from '@/core/analytics/posthog';
import { configureApi } from '@/core/api/client';
import { isRefused } from '@/core/api/errors';
import * as local from '@/core/storage/mmkv';
import { deleteToken, readToken, writeToken } from '@/core/storage/secure';

import { endSession, exchangeToken, fetchMe, switchWorkspace } from './api';
import { pickWorkspace } from './normalize';
import type { Me, Workspace } from './types';

/**
 * The session: who is signed in and which workspace is open. The app's
 * version of the web panel's SessionProvider (hostnsoft app/lib/session.tsx).
 *
 * - The token is the session. It lives in the keychain and in memory here.
 * - Who was signed in last time is remembered, so the app opens at once and
 *   /auth/me confirms or replaces it afterwards.
 * - Only an answer of "not signed in" ends the session. A request that got no
 *   answer says nothing about who is signed in.
 */

export type SessionStatus =
  | 'loading' // a token, nobody remembered, /auth/me not answered yet
  | 'authed'
  | 'anon'
  | 'unreachable'; // a token, nobody remembered, and the API gave no answer

const ME_KEY = 'session.me';
const WORKSPACE_KEY = 'session.activeWorkspace';

interface SessionState {
  status: SessionStatus;
  me: Me | null;
  activeCompanyId: string | null;
  /** Why the last sign-in did not finish, in words to show. */
  authError: string | null;
  signingOut: boolean;

  /** Called once when the app starts. Reads only the phone; no waiting. */
  boot: () => void;
  /** Asks the API who is signed in. Safe to call again (pull to refresh, Try again). */
  refresh: () => Promise<void>;
  /**
   * Finishes a sign-in with the token the sign-in page returned. `exchanged`:
   * the website's bridge already exchanged it (hostnsoft
   * /api/auth/connector-callback answers only after the API accepted it).
   */
  signInWithToken: (token: string, options?: { exchanged?: boolean }) => Promise<void>;
  setAuthError: (message: string | null) => void;
  setActiveWorkspace: (companyId: string) => void;
  signOut: () => Promise<void>;
}

/** The token, in memory. Read by the API client on every request. */
let token: string | null = null;
let checkingSession = false;

function forgetEverything(): void {
  resetAnalytics();
  token = null;
  void deleteToken();
  local.clearAll();
}

export const useSession = create<SessionState>((set, get) => ({
  status: 'loading',
  me: null,
  activeCompanyId: null,
  authError: null,
  signingOut: false,

  boot: () => {
    token = readToken();
    if (!token) {
      set({ status: 'anon', me: null, activeCompanyId: null });
      return;
    }
    const remembered = local.readJson<Me>(ME_KEY);
    if (remembered?.id && Array.isArray(remembered.companies)) {
      set({
        status: 'authed',
        me: remembered,
        activeCompanyId: pickWorkspace(remembered.companies, null, local.readString(WORKSPACE_KEY)),
      });
    } else {
      set({ status: 'loading' });
    }
    void get().refresh();
  },

  refresh: async () => {
    if (!token) return;
    if (get().status === 'unreachable') set({ status: 'loading' });
    try {
      const me = await fetchMe();
      local.writeJson(ME_KEY, me);
      identify(me.id);
      set({
        status: 'authed',
        me,
        authError: null,
        activeCompanyId: pickWorkspace(
          me.companies,
          get().activeCompanyId,
          local.readString(WORKSPACE_KEY),
        ),
      });
    } catch (e) {
      if (isRefused(e)) {
        forgetEverything();
        set({ status: 'anon', me: null, activeCompanyId: null });
        return;
      }
      // No answer. With last visit on screen, keep it; the next read confirms
      // or ends it. With nothing to show, say so and offer Try again.
      if (!get().me) set({ status: 'unreachable' });
    }
  },

  signInWithToken: async (fresh, options) => {
    set({ authError: null, status: 'loading' });
    try {
      // The API learns the token here. The sign-in page's bridge already did
      // this before it sent the token back, so that path skips it: a second
      // exchange was one more full wait before Home. A token it has already
      // seen is refused or ignored, and /auth/me below decides either way.
      if (!options?.exchanged) {
        await exchangeToken(fresh).catch((e) => {
          if (!isRefused(e)) throw e;
        });
      }
      const me = await fetchMe(fresh);
      // A sign-in may be somebody else: drop what was remembered first.
      local.clearAll();
      writeToken(fresh);
      token = fresh;
      local.writeJson(ME_KEY, me);
      identify(me.id);
      set({
        status: 'authed',
        me,
        activeCompanyId: pickWorkspace(me.companies, null, null),
      });
    } catch (e) {
      const message =
        e instanceof Error && e.message ? e.message : 'Sign-in failed. Please try again.';
      set({
        status: 'anon',
        me: null,
        activeCompanyId: null,
        authError: isRefused(e) ? 'That sign-in couldn’t be verified. Please try again.' : message,
      });
    }
  },

  setAuthError: (message) => set({ authError: message }),

  setActiveWorkspace: (companyId) => {
    if (companyId === get().activeCompanyId) return;
    set({ activeCompanyId: companyId });
    local.writeString(WORKSPACE_KEY, companyId);
    group(companyId);
    // Best effort: the screen has already switched.
    switchWorkspace(companyId).catch(() => {});
  },

  signOut: async () => {
    if (get().signingOut) return;
    set({ signingOut: true });
    const ending = token;
    if (ending) await endSession(ending);
    forgetEverything();
    set({ status: 'anon', me: null, activeCompanyId: null, authError: null, signingOut: false });
  },
}));

configureApi({
  getToken: () => token,
  /* Any API 401. Some 401s are answers, not a dead session, so confirm with
     /auth/me first; refresh() signs out only when that is refused too. */
  onUnauthorized: () => {
    if (checkingSession || !token) return;
    checkingSession = true;
    useSession
      .getState()
      .refresh()
      .finally(() => {
        checkingSession = false;
      });
  },
});

/** The open workspace, or null while there is none. */
export function useActiveWorkspace(): Workspace | null {
  return useSession((s) => s.me?.companies.find((c) => c.companyId === s.activeCompanyId) ?? null);
}
