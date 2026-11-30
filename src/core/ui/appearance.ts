import { colorScheme } from 'nativewind';
import { createMMKV } from 'react-native-mmkv';
import { create } from 'zustand';

/**
 * Appearance: follow the phone, or always light, or always dark (the web
 * panel has the same three). It belongs to the phone, not the account, so it
 * is kept apart from what sign-out wipes and survives it.
 */
export type Appearance = 'system' | 'light' | 'dark';

const device = createMMKV({ id: 'embarko-device' });
const KEY = 'appearance';

function saved(): Appearance {
  const v = device.getString(KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

interface AppearanceState {
  appearance: Appearance;
  setAppearance: (next: Appearance) => void;
}

export const useAppearance = create<AppearanceState>((set) => ({
  appearance: saved(),
  setAppearance: (next) => {
    device.set(KEY, next);
    colorScheme.set(next);
    set({ appearance: next });
  },
}));

/** Called once when the app starts, before the first screen draws. */
export function applySavedAppearance(): void {
  colorScheme.set(saved());
}
