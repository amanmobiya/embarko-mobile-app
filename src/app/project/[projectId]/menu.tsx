import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ComponentType } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';

import { useColors } from '@/core/ui/colors';
import { Copy, Sparkles } from '@/core/ui/icons';
import { useAppCan, useProject } from '@/features/app-detail/hooks';
import { APP } from '@/features/app-detail/strings';
import { appUrl } from '@/shared/site';

/**
 * ⋯ on an app: what the header has no room for (after the web panel's menu in
 * AppScreen.tsx): Update with your AI and Copy address. Members, Activity
 * and Details are the app's tabs, not rows here.
 */
export default function AppMenuSheet() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { project: p } = useProject(projectId);
  const can = useAppCan(projectId);

  if (!p) return <View className="h-24 bg-card" />;
  const mayDeploy = !p.trashedAt && can('app.deploy');

  function copyAddress() {
    if (!p) return;
    Clipboard.setStringAsync(appUrl(p.slug)).then(
      () => toast.success(APP.addressCopied),
      () => toast.error(APP.addressNotCopied),
    );
    router.back();
  }

  return (
    <View className="bg-card pt-7" style={{ paddingBottom: insets.bottom + 16 }}>
      <Text className="px-5 pb-2 text-sm font-semibold text-faint" numberOfLines={1}>
        {p.name}
      </Text>
      {mayDeploy ? (
        <Row
          icon={Sparkles}
          label={APP.updateWithAi}
          onPress={() =>
            router.replace({
              pathname: '/project/[projectId]/deploy',
              params: { projectId, why: 'update' },
            })
          }
        />
      ) : null}
      <Row icon={Copy} label={APP.copyAddress} onPress={copyAddress} />
    </View>
  );
}

function Row({
  icon: Icon,
  label,
  onPress,
}: {
  icon: ComponentType<{ size?: number; color?: string }>;
  label: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[52px] flex-row items-center gap-3 px-5 active:bg-muted"
    >
      <Icon size={18} color={colors.foreground} />
      <Text className="text-base text-foreground">{label}</Text>
    </Pressable>
  );
}
