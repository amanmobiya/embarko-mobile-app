import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PutOnline } from '@/features/home/PutOnline';
import { HOME } from '@/features/home/strings';
import { useProjects } from '@/features/home/useProjects';

/**
 * Put something online (hostnsoft CLAUDE.md §2): a sheet with one button and
 * three steps. No form, no name field, no upload. What the AI deploys appears
 * on Home by itself.
 */
export default function PutOnlineSheet() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  const count = useProjects().data?.length ?? 0;

  return (
    <View className="gap-2 bg-card px-5 pt-8" style={{ paddingBottom: insets.bottom + 24 }}>
      <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
        {HOME.putOnline}
      </Text>
      <Text className="mb-4 text-base text-muted-foreground">{HOME.putOnlineLine}</Text>
      <PutOnline steps={HOME.putOnlineSteps} appCount={count} />
      {/* For an AI that asks for a key instead of taking the prompt. */}
      <Pressable
        accessibilityRole="link"
        onPress={() => {
          router.back();
          router.push('/connect');
        }}
        className="mt-3 min-h-[44px] justify-center active:opacity-70"
      >
        <Text className="text-sm text-muted-foreground underline">Connect your AI</Text>
      </Pressable>
    </View>
  );
}
