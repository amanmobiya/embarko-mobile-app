import { Stack } from 'expo-router';

import { useColors } from '@/core/ui/colors';

/** This tab's own stack: its screens push here and stay when the tab is left. */
export default function TabStack() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    />
  );
}
