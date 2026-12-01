import { Stack } from 'expo-router';

import { useColors } from '@/core/ui/colors';

/** The Members tab's stack: the list, then one member, choosing apps, and inviting. */
export default function MembersStack() {
  const colors = useColors();
  const sheet = {
    presentation: 'formSheet' as const,
    sheetAllowedDetents: [0.75, 0.95],
    sheetGrabberVisible: true,
    contentStyle: { backgroundColor: colors.card },
  };
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen
        name="[userId]"
        options={sheet}
        dangerouslySingular={(name, params) => `${name}-${params.userId}`}
      />
      <Stack.Screen name="apps" options={sheet} dangerouslySingular />
      <Stack.Screen name="invite" options={sheet} dangerouslySingular />
    </Stack>
  );
}
