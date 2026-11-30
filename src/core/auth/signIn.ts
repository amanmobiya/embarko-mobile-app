import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { capture } from '@/core/analytics/posthog';
import { env } from '@/core/config/env';

import { parseSignInReturn, signInErrorMessage } from './returnUrl';
import { useSession } from './session';

/** False until the backend team's sign-in page exists (EXPO_PUBLIC_SIGN_IN_URL). */
export const signInConnected = env.signInUrl !== null;

/**
 * Opens the sign-in page in the system's secure browser and finishes the
 * sign-in with the token it returns to <scheme>://auth?token=… .
 *
 * Never a WebView: Google refuses to sign in inside one.
 *
 * TO CONFIRM with the backend team when the page exists: the name of the
 * parameter that tells the page where to return. `redirect_uri` is a
 * placeholder until then.
 */
export async function startSignIn(): Promise<void> {
  const { setAuthError } = useSession.getState();
  if (!env.signInUrl) {
    setAuthError('Sign-in isn’t connected yet.');
    return;
  }
  setAuthError(null);
  capture('auth_started');

  const returnTo = Linking.createURL('auth');
  const joiner = env.signInUrl.includes('?') ? '&' : '?';
  const url = `${env.signInUrl}${joiner}redirect_uri=${encodeURIComponent(returnTo)}`;

  const result = await WebBrowser.openAuthSessionAsync(url, returnTo);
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
    await signInWithToken(back.token);
  } else if (back.kind === 'error') {
    capture('auth_failed', { code: back.code });
    setAuthError(signInErrorMessage(back.code));
  }
}
