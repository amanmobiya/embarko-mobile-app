import { createMMKV } from 'react-native-mmkv';

/**
 * Fast local storage for what the app remembers between launches so it can
 * open without waiting for the network: who was signed in and which workspace
 * was open. Never the token (./secure) and never anything secret.
 */
export const storage = createMMKV({ id: 'embarko' });

export function readJson<T>(key: string): T | null {
  try {
    const raw = storage.getString(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    storage.set(key, JSON.stringify(value));
  } catch {
    // Not remembered this time; the next launch asks the API instead.
  }
}

export function readString(key: string): string | null {
  return storage.getString(key) ?? null;
}

export function writeString(key: string, value: string): void {
  storage.set(key, value);
}

export function remove(key: string): void {
  storage.remove(key);
}

/** Everything remembered about the signed-in person. Called on sign-out. */
export function clearAll(): void {
  storage.clearAll();
}
