import '../global.css';

import * as Device from 'expo-device';
import { Stack } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Toaster } from 'sonner-native';

import { useSession } from '@/core/auth/session';
import { QueryProvider } from '@/core/query/QueryProvider';
import { useColors } from '@/core/ui/colors';

SplashScreen.preventAutoHideAsync();

// Reads only the phone (the keychain and what was remembered), so the first
// screen is already the right one: no spinner before Home for a returning
// member. /auth/me then confirms it in the background.
useSession.getState().boot();

/**
 * The root: providers, mounted once, and the guard that decides which screens
 * exist. Signed in → the panel (four tabs) and the screens that open over it.
 * Signed out → sign-in. A screen that is not allowed is not there to reach,
 * so a link to it lands on the first screen that is.
 */
export default function RootLayout() {
  const status = useSession((s) => s.status);
  const colors = useColors();

  useEffect(() => {
    // Phones stay in portrait; tablets may rotate. iOS reads this from the
    // app config, Android needs it set here.
    if (Device.deviceType === Device.DeviceType.PHONE) {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    }
    SplashScreen.hideAsync();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryProvider>
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            headerShown: false,
            // The page ground under every screen, so a transition never
            // flashes white.
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Protected guard={status === 'authed'}>
            <Stack.Screen name="(panel)" />
            {/* An app opens over the tabs, so it gets the full height. */}
            <Stack.Screen name="project/[projectId]" />
            {/* Short choices are native bottom sheets, not full screens. */}
            <Stack.Screen
              name="put-online"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: 'fitToContents',
                sheetGrabberVisible: true,
                contentStyle: { backgroundColor: colors.card },
              }}
            />
            <Stack.Screen
              name="workspace-menu"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: [0.5, 0.9],
                sheetGrabberVisible: true,
                contentStyle: { backgroundColor: colors.card },
              }}
            />
          </Stack.Protected>
          <Stack.Protected guard={status === 'anon'}>
            <Stack.Screen name="(auth)/sign-in" options={{ animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={status === 'loading' || status === 'unreachable'}>
            <Stack.Screen name="starting" options={{ animation: 'fade' }} />
          </Stack.Protected>
        </Stack>
        {/* Short confirmations: "Address copied". */}
        <Toaster position="bottom-center" />
      </QueryProvider>
    </GestureHandlerRootView>
  );
}
