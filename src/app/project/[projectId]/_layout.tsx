import { Stack } from 'expo-router';

import { useColors } from '@/core/ui/colors';

/** One app's stack: the app itself, its short choices as sheets, then its pages. */
export default function AppLayout() {
  const colors = useColors();
  const sheet = {
    presentation: 'formSheet',
    sheetAllowedDetents: 'fitToContents',
    sheetGrabberVisible: true,
    contentStyle: { backgroundColor: colors.card },
  } as const;

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="menu" options={sheet} />
      <Stack.Screen name="deploy" options={sheet} />
      {/* The pages under Details push over the app. */}
      <Stack.Screen name="versions" />
      <Stack.Screen name="domain" />
      <Stack.Screen name="secrets" />
      <Stack.Screen name="files" />
      <Stack.Screen name="visits" />
      <Stack.Screen name="settings" />
    </Stack>
  );
}
