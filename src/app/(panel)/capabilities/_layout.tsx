import { Stack } from 'expo-router';

import { useColors } from '@/core/ui/colors';

/** The Capabilities tab's stack: the list, then one capability as a sheet. */
export default function CapabilitiesStack() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen
        name="[id]"
        dangerouslySingular={(name, params) => `${name}-${params.id}`}
        options={{
          presentation: 'formSheet',
          sheetAllowedDetents: [0.6, 0.95],
          sheetGrabberVisible: true,
          contentStyle: { backgroundColor: colors.card },
        }}
      />
    </Stack>
  );
}
