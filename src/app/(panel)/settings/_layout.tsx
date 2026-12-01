import { Stack } from 'expo-router';

import { useColors } from '@/core/ui/colors';

/**
 * The Settings tab's stack: this workspace, then Trash and Developer.
 * Each page is open at most once, so a double tap never stacks it twice.
 */
export default function SettingsStack() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="trash" dangerouslySingular />
      <Stack.Screen name="developer" dangerouslySingular />
    </Stack>
  );
}
