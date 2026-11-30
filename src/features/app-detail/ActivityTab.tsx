import { FlashList } from '@shopify/flash-list';
import { memo } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';

import { errorMessage } from '@/core/api/errors';
import { useCopyPrompt } from '@/core/prompt/useCopyPrompt';
import { useColors } from '@/core/ui/colors';
import { Check, WandSparkles } from '@/core/ui/icons';
import { consoleFixBuildPrompt } from '@/shared/deployPrompt';
import { relativeTime } from '@/shared/format';
import { stateOf } from '@/shared/status';
import type { Deployment, Project } from '@/shared/types';

import { FixWithAi } from './FixWithAi';
import { useDeployments } from './hooks';
import { APP } from './strings';

/**
 * The app's Activity tab: one line per update, newest first (after the web
 * panel's activity page). What needs someone now comes first, with its Fix
 * with your AI, for whoever looks after the app.
 *
 * Who made an update is said as the AI that sent it ("by claude-code"): the
 * API does not record which member yet.
 */
export function ActivityTab({
  project,
  looksAfter,
  mayFix,
}: {
  project: Project;
  looksAfter: boolean;
  mayFix: boolean;
}) {
  const colors = useColors();
  const { data: updates, isError, error, refetch, isRefetching } = useDeployments(project.id);
  const oldestId = updates?.[updates.length - 1]?.id;
  const needsSomeone = looksAfter && stateOf(project).tone === 'attention';

  const header = (
    <View>
      {needsSomeone ? (
        <View className="border-b border-border bg-card px-5 py-6">
          <FixWithAi project={project} mayFix={mayFix} />
        </View>
      ) : null}
      {isError && updates ? (
        <Text className="px-5 pt-3 text-sm text-muted-foreground">{errorMessage(error)}</Text>
      ) : null}
    </View>
  );

  const empty = !updates ? (
    isError ? (
      <Text accessibilityRole="alert" className="px-5 pt-4 text-base text-destructive">
        {errorMessage(error)}
      </Text>
    ) : (
      <Text className="px-5 pt-4 text-base text-muted-foreground">{APP.activityLoading}</Text>
    )
  ) : (
    <Text className="px-5 pt-4 text-base text-muted-foreground">{APP.activityEmpty}</Text>
  );

  return (
    <FlashList<Deployment>
      data={updates ?? []}
      keyExtractor={(d) => d.id}
      renderItem={({ item }) => (
        <UpdateLine d={item} first={item.id === oldestId} appName={project.slug} mayFix={mayFix} />
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          tintColor={colors.mutedForeground}
        />
      }
    />
  );
}

function who(d: Deployment): string | null {
  if (d.source === 'embarko') return APP.byEmbarko;
  if (d.source === 'dashboard') return APP.fromPanel;
  if (d.agentName) return `by ${d.agentName}`;
  if (d.source === 'agent') return APP.byAnAi;
  return null;
}

/** "Updated by claude-code · 2h ago", with what that update did to the app. */
const UpdateLine = memo(function UpdateLine({
  d,
  first,
  appName,
  mayFix,
}: {
  d: Deployment;
  first: boolean;
  appName: string;
  mayFix: boolean;
}) {
  const by = who(d);
  const state =
    d.status === 'in_progress'
      ? { word: APP.puttingOnline, text: 'text-foreground', dot: 'bg-primary' }
      : d.status === 'failed'
        ? { word: APP.didntGoLive, text: 'text-destructive', dot: 'bg-destructive' }
        : d.isCurrent
          ? { word: APP.liveNow, text: 'text-success-ink', dot: 'bg-success' }
          : null;

  return (
    <View className="gap-1.5 border-b border-border px-5 py-3">
      <View className="flex-row items-start gap-2.5">
        <View className={`mt-2 h-1.5 w-1.5 rounded-full ${state?.dot ?? 'bg-faint'}`} />
        <View className="flex-1">
          <Text className="text-base text-foreground">
            <Text className="font-medium">{first ? APP.deployed : APP.updated}</Text>
            {by ? <Text className="text-muted-foreground"> {by}</Text> : null}
            <Text className="text-muted-foreground"> · {relativeTime(d.createdAt)}</Text>
          </Text>
          {d.note ? <Text className="mt-0.5 text-sm text-muted-foreground">{d.note}</Text> : null}
        </View>
        {state ? <Text className={`text-xs font-medium ${state.text}`}>{state.word}</Text> : null}
      </View>
      {d.status === 'failed' && mayFix ? (
        <FixBuild appName={appName} error={d.errorDetail} />
      ) : null}
    </View>
  );
});

/** A failed update's own Fix with your AI: a quiet text button on its line. */
function FixBuild({ appName, error }: { appName: string; error: string | null }) {
  const colors = useColors();
  const prompt = useCopyPrompt({
    event: { name: 'fix_with_ai_clicked', props: { kind: 'build' } },
    build: () => consoleFixBuildPrompt({ appName, error }),
  });
  const copied = prompt.phase === 'copied';
  const Icon = copied ? Check : WandSparkles;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => void prompt.copy()}
      className="ml-4 min-h-[36px] flex-row items-center gap-1.5 self-start active:opacity-70"
    >
      <Icon size={14} color={colors.foreground} />
      <Text className="text-sm font-medium text-foreground">
        {copied ? APP.pasteInAi : APP.fixWithAi}
      </Text>
    </Pressable>
  );
}
