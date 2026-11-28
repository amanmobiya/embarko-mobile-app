import * as SecureStore from 'expo-secure-store';

/**
 * The device keychain (iOS Keychain, Android Keystore). Only the sign-in token
 * lives here. Everything else that is remembered goes in ./mmkv.
 */
const TOKEN_KEY = 'embarko.token';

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
