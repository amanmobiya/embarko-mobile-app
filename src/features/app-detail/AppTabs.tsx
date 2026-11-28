import { Pressable, Text, View } from 'react-native';

import { APP } from './strings';

export type AppTab = 'app' | 'members' | 'activity' | 'details';

/**
 * One app, four tabs, the same four as the web panel (hostnsoft
 * AppScreen.tsx): App · Members · Activity · Details. Details is the
 * hosting, so it is there only for someone who looks after the app.
 */
export function AppTabs({
  tab,
  onChange,
  showDetails,
}: {
  tab: AppTab;
  onChange: (tab: AppTab) => void;
  showDetails: boolean;
}) {
  const tabs: AppTab[] = showDetails
    ? ['app', 'members', 'activity', 'details']
    : ['app', 'members', 'activity'];
  return (
    <View
      accessibilityRole="tablist"
      className="flex-row border-b border-border bg-background px-2"
    >
      {tabs.map((id) => {
        const on = id === tab;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(id)}
            className={`h-11 justify-center border-b-2 px-3 active:opacity-70 ${
              on ? 'border-foreground' : 'border-transparent'
            }`}
          >
            <Text
              className={`text-sm font-medium ${on ? 'text-foreground' : 'text-muted-foreground'}`}
            >
              {APP.tabs[id]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
