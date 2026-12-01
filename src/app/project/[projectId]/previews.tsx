import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/core/ui/Avatar';
import { useColors } from '@/core/ui/colors';
import { Check, Plus } from '@/core/ui/icons';
import { useProject } from '@/features/app-detail/hooks';
import { previewState, usePreviewPick, usePreviews } from '@/features/app-detail/previews';
import { useAppRights } from '@/features/app-detail/useAppRights';
import { relativeTime } from '@/shared/format';

/**
 * Pick what the App tab shows: live, or one of the app's previews (after the
 * web panel's PreviewSwitcher). Someone who may start a preview starts one
 * from here, with a prompt for their AI.
 */
export default function PreviewsSheet() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const router = useSafeRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { project } = useProject(projectId);
  const rows = usePreviews(project);
  const picked = usePreviewPick((s) => s.picked[projectId]);
  const pick = usePreviewPick((s) => s.pick);
  const rights = useAppRights(project ?? ({ id: projectId } as never), null);

  function choose(previewId: string | null) {
    pick(projectId, previewId);
    router.back();
  }

  return (
    <ScrollView
      className="bg-card"
      contentContainerStyle={{ paddingTop: 28, paddingBottom: insets.bottom + 24 }}
    >
      <Text className="px-5 pb-2 text-sm font-semibold uppercase text-faint">Show</Text>
      <Row on={!picked} onPress={() => choose(null)}>
        <Text className="text-base font-semibold text-foreground">Live</Text>
        <Text className="text-sm text-muted-foreground">What everyone sees</Text>
      </Row>

      {rows === null ? (
        <Text className="px-5 py-3 text-base text-muted-foreground">Loading previews…</Text>
      ) : rows.length === 0 ? (
        <Text className="px-5 py-3 text-base text-muted-foreground">No previews yet.</Text>
      ) : (
        rows.map((r) => {
          const state = previewState(r);
          return (
            <Row key={r.id} on={picked === r.id} onPress={() => choose(r.id)}>
              <View className="flex-row items-center gap-2">
                {r.who ? (
                  <Avatar
                    name={r.who.name}
                    email={r.who.email}
                    avatarUrl={r.who.avatarUrl}
                    size={18}
                  />
                ) : null}
                <Text className="shrink text-base font-semibold text-foreground" numberOfLines={1}>
                  {r.name}
                </Text>
              </View>
              <Text
                className={`text-sm ${state.attention ? 'text-destructive' : 'text-muted-foreground'}`}
              >
                {[r.whoName, state.text, relativeTime(r.lastActiveAt)].filter(Boolean).join(' · ')}
              </Text>
            </Row>
          );
        })
      )}

      {rights.canPreview ? (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.replace({
              pathname: '/project/[projectId]/deploy',
              params: { projectId, why: rights.contributor ? 'change' : 'update' },
            })
          }
          className="mt-2 min-h-[52px] flex-row items-center gap-3 border-t border-border px-5 active:bg-muted"
        >
          <Plus size={18} color={colors.foreground} />
          <Text className="text-base text-foreground">
            {rights.contributor ? 'Make a change' : 'Try a change on a preview'}
          </Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

function Row({
  on,
  onPress,
  children,
}: {
  on: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      className="min-h-[60px] flex-row items-center gap-3 px-5 py-2 active:bg-muted"
    >
      <View className="flex-1 gap-0.5">{children}</View>
      {on ? <Check size={18} color={colors.foreground} /> : null}
    </Pressable>
  );
}
