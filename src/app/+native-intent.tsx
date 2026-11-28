import * as WebBrowser from 'expo-web-browser';

import { isSignInReturn } from '@/core/auth/returnUrl';
import { finishSignIn } from '@/core/auth/signIn';
import { resolveLink } from '@/core/navigation/links';

/**
 * Every link that opens the app passes through here before the router sees
 * it.
 *
 * - The sign-in page's return address carries the token, so it is taken here
 *   and never becomes a screen address. (On iOS the secure browser hands it
 *   straight back to startSignIn; on Android it can arrive as a link, even
 *   into a freshly started app.)
 * - A web panel address (embarko.ai/app/…) is mapped to the app's own screen.
 * - A web address the app has no screen for opens in the browser.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (isSignInReturn(path)) {
    void finishSignIn(path);
    return '/';
  }
  const target = resolveLink(path);
  if (target.kind === 'browser') {
    void WebBrowser.openBrowserAsync(target.url).catch(() => {});
    return '/';
  }
  return target.path;
}
