import { FlashList } from '@shopify/flash-list';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { errorMessage } from '@/core/api/errors';
import { useActiveWorkspace } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { Notice } from '@/core/ui/Notice';
import { ChevronDown, Search } from '@/core/ui/icons';
import { AppRow } from '@/features/home/AppRow';
import { useDeployWatch } from '@/features/home/deployWatch';
import { FirstApp, NoAppsShared } from '@/features/home/HomeEmpty';
import { HOME } from '@/features/home/strings';
import { appLimitLine, deployLimitLine } from '@/features/home/limits';
import { useProjects } from '@/features/home/useProjects';
import { useWorkspaceLimits } from '@/features/home/useWorkspaceLimits';
import { stateOf } from '@/shared/status';
import type { Project } from '@/shared/types';

/** The Find field appears once the list is longer than a screen (the web's number). */
const FIND_FROM = 11;

/**
 * Home: where a member starts (hostnsoft CLAUDE.md §1, WorkspaceHome.tsx).
 *
 * The workspace's name, one red line when something needs attention, then
 * every app as one row, newest first. A phone is for checking and opening.
 *
 * Words first: the title and Put something online are on screen in the first
 * frame. Only the list waits, in its own place, and it opens on last visit's
 * copy.
 */
export default function HomeScreen() {
  const router = useSafeRouter();
  const colors = useColors();
  const workspace = useActiveWorkspace();
  const { can, settled, role } = usePermissions();
  const { data: projects, isError, error, refetch, isRefetching } = useProjects();
  const [query, setQuery] = useState('');
  // Said only once a limit is reached, and only to someone who adds apps.
  const limits = useWorkspaceLimits();
  const deployLimit = deployLimitLine(
    limits?.deployLimit,
    workspace?.companyName || 'This workspace',
    'workspace',
  );
  const appLimit = appLimitLine(limits?.appLimit);
  const [pulling, setPulling] = useState(false);

  // The web's rules: until the answer is known, apps show and adding waits.
  const canView = !settled || can('app.view');
  const canAdd = settled && can('app.create');

  // The new app has arrived: stop the gentle re-reading the copy started.
  const countAtCopy = useDeployWatch((s) => s.countAtCopy);
  const stopWatch = useDeployWatch((s) => s.stop);
  const count = projects?.length ?? null;
  useEffect(() => {
    if (countAtCopy !== null && count !== null && count > countAtCopy) stopWatch();
  }, [count, countAtCopy, stopWatch]);

  const attention = useMemo(
    () => (projects ?? []).filter((p) => stateOf(p).tone === 'attention'),
    [projects],
  );
  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      !projects ? [] : !q ? projects : projects.filter((p) => p.name.toLowerCase().includes(q)),
    [projects, q],
  );

  function openApp(projectId: string) {
    router.push({ pathname: '/project/[projectId]', params: { projectId } });
  }

  async function onPull() {
    setPulling(true);
    try {
      await refetch();
    } finally {
      setPulling(false);
    }
  }

  const empty = projects?.length === 0;
  const showList = canView && !!projects && !empty;

  const header = (
    <View className="gap-4 pb-3 pt-6">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${workspace?.companyName ?? HOME.titleFallback}, workspace menu`}
        onPress={() => router.push('/workspace-menu')}
        className="flex-row items-center gap-2 px-5 active:opacity-70"
      >
        <Text className="shrink text-3xl font-bold text-foreground" numberOfLines={1}>
          {workspace?.companyName || HOME.titleFallback}
        </Text>
        <ChevronDown size={22} color={colors.mutedForeground} />
      </Pressable>

      {isError && projects ? (
        <Text className="px-5 text-sm text-muted-foreground">
          {HOME.showingLast} {errorMessage(error)}
        </Text>
      ) : null}

      {showList && attention.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => openApp(attention[0].id)}
          className="min-h-[44px] flex-row items-center gap-2 px-5 active:opacity-70"
        >
          <View className="h-2 w-2 rounded-full bg-destructive" />
          <Text className="text-base font-medium text-destructive">
            {HOME.attention(attention.length)}
          </Text>
        </Pressable>
      ) : null}

      {canAdd && deployLimit ? (
        <View className="mx-5">
          <Notice {...deployLimit} />
        </View>
      ) : null}
      {canAdd && appLimit ? (
        <View className="mx-5">
          <Notice {...appLimit} />
        </View>
      ) : null}

      {showList && canAdd ? (
        <Button className="mx-5" onPress={() => router.push('/put-online')}>
          {HOME.putOnline}
        </Button>
      ) : null}

      {showList && projects.length >= FIND_FROM ? (
        <View className="mx-5 h-11 flex-row items-center gap-2 border border-border px-3">
          <Search size={16} color={colors.mutedForeground} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={HOME.find}
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Find an app"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
            className="flex-1 text-base text-foreground"
          />
        </View>
      ) : null}
    </View>
  );

  const body = !canView ? (
    <NoAppsShared billing={role === 'billing'} onBilling={() => router.push('/billing')} />
  ) : !projects ? (
    isError ? (
      <View className="gap-3 px-5 pt-2">
        <Text accessibilityRole="alert" className="text-base text-destructive">
          {errorMessage(error)}
        </Text>
        <Button variant="outline" onPress={() => void refetch()} busy={isRefetching}>
          {HOME.tryAgain}
        </Button>
      </View>
    ) : (
      <Text className="px-5 pt-2 text-base text-muted-foreground">{HOME.loading}</Text>
    )
  ) : empty ? (
    canAdd ? (
      <FirstApp />
    ) : (
      <NoAppsShared billing={false} />
    )
  ) : (
    <Text className="px-5 py-6 text-base text-muted-foreground">
      {HOME.nothingMatches(query.trim())}
    </Text>
  );

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <FlashList<Project>
        data={showList ? shown : []}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <AppRow project={item} onOpen={openApp} />}
        ListHeaderComponent={header}
        ListEmptyComponent={body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => void onPull()}
            tintColor={colors.mutedForeground}
          />
        }
      />
    </SafeAreaView>
  );
}
