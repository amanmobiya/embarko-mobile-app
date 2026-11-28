import { Text } from 'react-native';

import { Screen } from '@/core/ui/Screen';

/** Module 3 placeholder: the tab and its words. Module 8 builds the screen. */
export default function SettingsScreen() {
  return (
    <Screen title="Settings" subtitle="This workspace: its name and files.">
      <Text className="text-base text-muted-foreground">Settings will appear here.</Text>
    </Screen>
  );
}
