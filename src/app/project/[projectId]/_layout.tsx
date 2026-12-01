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
      <Stack.Screen name="previews" options={{ ...sheet, sheetAllowedDetents: [0.5, 0.9] }} />
      <Stack.Screen name="put-live" options={{ ...sheet, sheetAllowedDetents: [0.6, 0.95] }} />
      <Stack.Screen name="ask-review" options={sheet} />
      {/* The pages under Details push over the app. */}
      <Stack.Screen name="versions" dangerouslySingular />
      <Stack.Screen name="domain" dangerouslySingular />
      <Stack.Screen name="secrets" dangerouslySingular />
      <Stack.Screen name="files" dangerouslySingular />
      <Stack.Screen name="visits" dangerouslySingular />
      <Stack.Screen name="settings" dangerouslySingular />
    </Stack>
  );
}
