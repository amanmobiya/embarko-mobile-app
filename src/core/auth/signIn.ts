import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { capture } from '@/core/analytics/posthog';
import { env } from '@/core/config/env';
import { takePendingSignIn, writePendingSignIn } from '@/core/storage/secure';

import { randomString } from './random';
import { parseSignInReturn, signInErrorMessage, signInPageUrl } from './returnUrl';
import { useSession } from './session';

/** False until EXPO_PUBLIC_SIGN_IN_URL is set (https://embarko.ai/connector/login). */
export const signInConnected = env.signInUrl !== null;

/** A sign-in left open longer than this is not finished. */
const PENDING_MAX_MS = 15 * 60 * 1000;

/**
 * Opens the website's sign-in page (/connector/login, the same page the AI
 * connector uses) in the phone's secure browser. After MSG91, the website
 * sends the browser to <scheme>://auth?token=…&state=… .
 *
 * The token travels in that link for now (owner, 2026-11-30). Later
 * hostnsoft-api swaps a one-time code for it, so a token never does.
 *
 * Never a WebView: Google refuses to sign in inside one.
 */
export async function startSignIn(): Promise<void> {
  const { setAuthError } = useSession.getState();
  if (!env.signInUrl) {
    setAuthError('Sign-in isn’t connected yet.');
    return;
  }
  setAuthError(null);
  capture('auth_started');

  const state = randomString(32);
  writePendingSignIn({ state, at: Date.now() });

  const returnTo = Linking.createURL('auth');
  const result = await WebBrowser.openAuthSessionAsync(
    signInPageUrl(env.signInUrl, returnTo, state),
    returnTo,
  );
  // Closed without signing in: nothing to say.
  if (result.type !== 'success') return;

  await finishSignIn(result.url);
}

/* On Android the same return address can reach the app twice: once from the
   browser and once as a link (+native-intent). A token is spent once. */
let handledToken: string | null = null;

/** Handles the address the sign-in page returned to. */
export async function finishSignIn(returnedUrl: string): Promise<void> {
  const { setAuthError, signInWithToken } = useSession.getState();
  const back = parseSignInReturn(returnedUrl);

  if (back.kind === 'token') {
    if (back.token === handledToken) return;
    handledToken = back.token;
    // Only a sign-in this phone started: a link made by someone else must not
    // sign the phone in to their account.
    const pending = takePendingSignIn();
    if (!pending || Date.now() - pending.at > PENDING_MAX_MS || pending.state !== back.state) {
      capture('auth_failed', { code: 'state_mismatch' });
      setAuthError(signInErrorMessage('state_mismatch'));
      return;
    }
    // The website exchanged this token before sending it back.
    await signInWithToken(back.token, { exchanged: true });
  } else if (back.kind === 'error') {
    takePendingSignIn();
    capture('auth_failed', { code: back.code });
    setAuthError(signInErrorMessage(back.code));
  }
}
