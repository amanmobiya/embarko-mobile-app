import { Tabs } from 'expo-router';
import { Blocks, Home, Settings, Users } from '@/core/ui/icons';

import { usePermissions } from '@/core/auth/usePermissions';
import { useColors } from '@/core/ui/colors';

/**
 * The four places, the same four as the web panel's sidebar (hostnsoft
 * CLAUDE.md §11), with the same words and icons. Everything else opens from
 * one of them.
 *
 * Each tab keeps its own stack and scroll position while the member is on
 * another tab.
 */
export default function PanelLayout() {
  const colors = useColors();
  const { can, settled } = usePermissions();
  // The web hides Capabilities from a role that cannot see apps. Until the
  // answer is known it stays, so it never appears a moment after launch.
  const seesCapabilities = !settled || can('app.view');

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.foreground,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="members"
        options={{
          title: 'Members',
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />
      <Tabs.Protected guard={seesCapabilities}>
        <Tabs.Screen
          name="capabilities"
          options={{
            title: 'Capabilities',
            tabBarIcon: ({ color, size }) => <Blocks color={color} size={size} />,
          }}
        />
      </Tabs.Protected>
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <Settings color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
