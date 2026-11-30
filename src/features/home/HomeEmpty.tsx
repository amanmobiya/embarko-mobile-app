import { Text, View } from 'react-native';

import { Button } from '@/core/ui/Button';

import { PutOnline } from './PutOnline';
import { HOME } from './strings';

/**
 * Home with nothing in the workspace yet. It is not a dead end: it starts the
 * job (hostnsoft CLAUDE.md §10). The headline never names a category: a page,
 * a report and an app all belong.
 */
export function FirstApp() {
  return (
    <View className="mx-5 mt-4 gap-2 bg-card px-5 py-8">
      <Text className="text-2xl font-bold text-foreground">{HOME.emptyTitle}</Text>
      <Text className="mb-4 text-base text-muted-foreground">{HOME.putOnlineLine}</Text>
      <PutOnline steps={HOME.emptySteps} appCount={0} />
    </View>
  );
}

/**
 * The empty list for someone who can't add apps: nothing is wrong and there
 * is nothing to deploy, only who decides what shows up here.
 */
export function NoAppsShared({ billing, onBilling }: { billing: boolean; onBilling?: () => void }) {
  return (
    <View className="mx-5 mt-4 gap-2 bg-card px-5 py-8">
      <Text className="text-xl font-bold text-foreground">
        {billing ? HOME.billingTitle : HOME.noneSharedTitle}
      </Text>
      <Text className="text-base text-muted-foreground">
        {billing ? HOME.billingLine : HOME.noneSharedLine}
      </Text>
      {billing && onBilling ? (
        <Button className="mt-3 self-start" onPress={onBilling}>
          Go to billing
        </Button>
      ) : null}
    </View>
  );
}
