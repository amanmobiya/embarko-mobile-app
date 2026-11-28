/**
 * Build-time configuration. EXPO_PUBLIC_* values are inlined by Expo, and only
 * for static dot access (process.env.EXPO_PUBLIC_X), so each one is read by
 * name here and nowhere else. Nothing secret belongs in these.
 */

/** hostnsoft-api, called directly with the proxy_auth_token header. */
const DEFAULT_API_URL = 'https://ship.embarko.ai/api';

/** A base URL with no trailing slash, so paths can always start with "/". */
export function trimBase(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function optional(value: string | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}

export const env = {
  apiUrl: trimBase(optional(process.env.EXPO_PUBLIC_API_URL) ?? DEFAULT_API_URL),
  /** The sign-in page that returns the token to the app (Module 1). */
  signInUrl: optional(process.env.EXPO_PUBLIC_SIGN_IN_URL),
  posthogKey: optional(process.env.EXPO_PUBLIC_POSTHOG_KEY),
  posthogHost: optional(process.env.EXPO_PUBLIC_POSTHOG_HOST),
  sentryDsn: optional(process.env.EXPO_PUBLIC_SENTRY_DSN),
} as const;
