import { Stack } from 'expo-router';

import { useColors } from '@/core/ui/colors';

/** Showcase: the list, one page to look after, and making a new page. */
export default function ShowcaseStack() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen
        name="[collectionId]"
        dangerouslySingular={(name, params) => `${name}-${params.collectionId}`}
      />
      <Stack.Screen name="new" dangerouslySingular />
    </Stack>
  );
}
