import { Stack } from 'expo-router';

import { useColors } from '@/core/ui/colors';

/** The Settings tab's stack: this workspace, then Trash and Developer. */
export default function SettingsStack() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    />
  );
}
