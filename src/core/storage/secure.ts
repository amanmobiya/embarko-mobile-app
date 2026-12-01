import * as SecureStore from 'expo-secure-store';

/**
 * The device keychain (iOS Keychain, Android Keystore). Only the sign-in token,
 * and the state of a sign-in under way, live here. Everything else
 * that is remembered goes in ./mmkv.
 */
const TOKEN_KEY = 'embarko.token';
const PENDING_KEY = 'embarko.signIn';

const OPTIONS: SecureStore.SecureStoreOptions = {
  // Readable after the phone has been unlocked once since it started, so the
  // app can open on a locked-then-unlocked phone without asking again.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

export function readToken(): string | null {
  try {
    return SecureStore.getItem(TOKEN_KEY, OPTIONS);
  } catch {
    return null;
  }
}

export function writeToken(token: string): void {
  SecureStore.setItem(TOKEN_KEY, token, OPTIONS);
}

export async function deleteToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY, OPTIONS);
  } catch {
    // Nothing stored, or the keychain refused: either way there is no token
    // the app will read back as valid.
  }
}

/**
 * The sign-in under way: the random state the return link must carry. Kept in
 * the keychain, not memory, because on Android the return link can start a
 * fresh copy of the app.
 */
export interface PendingSignIn {
  state: string;
  /** When it started (ms). */
  at: number;
}

export function writePendingSignIn(pending: PendingSignIn): void {
  SecureStore.setItem(PENDING_KEY, JSON.stringify(pending), OPTIONS);
}

/** Reads and forgets it: a sign-in is finished once. */
export function takePendingSignIn(): PendingSignIn | null {
  let raw: string | null = null;
  try {
    raw = SecureStore.getItem(PENDING_KEY, OPTIONS);
  } catch {
    return null;
  }
  void SecureStore.deleteItemAsync(PENDING_KEY, OPTIONS).catch(() => {});
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<PendingSignIn>;
    if (typeof p.state !== 'string' || typeof p.at !== 'number') return null;
    return { state: p.state, at: p.at };
  } catch {
    return null;
  }
}
