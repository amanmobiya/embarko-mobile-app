import { FlashList } from '@shopify/flash-list';
import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, RefreshControl, Text, View } from 'react-native';

import { deploymentsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { invalidate } from '@/core/query/invalidate';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { useAppCan, useDeployments, useProject } from '@/features/app-detail/hooks';
import { EmptyNote, ErrorLine, PageFrame } from '@/features/app-detail/PageFrame';
import { relativeTime } from '@/shared/format';
import type { Deployment } from '@/shared/types';

/** How many of the latest working versions can be put back (the web's number). */
const REDEPLOYABLE = 3;

/** Who made a version, in plain words. */
function madeBy(d: Deployment): string {
  if (d.source === 'dashboard') return 'Dashboard';
  if (d.source === 'agent') return d.agentName ?? 'AI agent';
  if (d.source === 'embarko') return 'Embarko';
  return d.triggeredBy ?? '';
}

/**
 * Versions: every update of the app, newest first, and putting an earlier one
 * back (after the web panel's Versions page). Putting a version back takes
 * seconds and never rebuilds; it lands as a new version at the top.
 *
 * Downloading the code opens a 10-minute link in the browser.
 *
 * Left out, because the web does them through its own server: the app's
 * messages (logs) and stopping a deploy in progress.
 */
export default function VersionsPage() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const { project } = useProject(projectId);
  const can = useAppCan(projectId);
  const mayDeploy = !project?.trashedAt && can('app.deploy');
  const { data: versions, isError, error, refetch, isRefetching } = useDeployments(projectId);

  // The app's code: Can contribute or more, unless the owner turned it off for
  // contributors. Can edit always may.
  const mayDownload = can('app.edit') && (project?.sourceDownloadEnabled !== false || mayDeploy);
  const download = useMutation({
    // A 10-minute link, made on the tap and opened at once.
    mutationFn: (deploymentId?: string) =>
      deploymentsApi.source(companyId as string, projectId, deploymentId),
    onSuccess: (src) => void WebBrowser.openBrowserAsync(src.url).catch(() => {}),
  });

  const putBack = useMutation({
    mutationFn: (deploymentId: string) =>
      deploymentsApi.rollback(companyId as string, projectId, deploymentId),
    onSettled: () => (companyId ? invalidate.project(companyId, projectId) : undefined),
  });

  // A failed version leaves nothing to put back, so only working ones count.
  const redeployable = new Set(
    (versions ?? [])
      .filter((d) => d.status === 'success')
      .slice(0, REDEPLOYABLE)
      .map((d) => d.id),
  );

  function ask(d: Deployment) {
    confirm({
      title: `Put ${d.version} back?`,
      body: `${project?.name ?? 'The app'} runs ${d.version} again, in a few seconds. Nothing is rebuilt.`,
      cta: 'Put this version back',
      onConfirm: () => putBack.mutate(d.id),
    });
  }

  const header = (
    <View>
      <Text className="px-5 pb-2 pt-4 text-base text-muted-foreground">
        {mayDeploy
          ? `You can put any of the last ${REDEPLOYABLE} versions back.`
          : 'Every version of this app, newest first.'}
      </Text>
      {mayDownload && versions?.some((d) => d.hasSource) ? (
        <Button
          variant="outline"
          className="mx-5 mb-2 self-start"
          busy={download.isPending && download.variables === undefined}
          disabled={download.isPending}
          onPress={() => download.mutate(undefined)}
        >
          {download.isPending && download.variables === undefined
            ? 'Getting the code…'
            : 'Download code'}
        </Button>
      ) : null}
      {download.isError ? <ErrorLine>{errorMessage(download.error)}</ErrorLine> : null}
      {putBack.isError ? <ErrorLine>{errorMessage(putBack.error)}</ErrorLine> : null}
      {isError && versions ? <ErrorLine>{errorMessage(error)}</ErrorLine> : null}
    </View>
  );

  const empty = !versions ? (
    isError ? (
      <ErrorLine>{errorMessage(error)}</ErrorLine>
    ) : (
      <Text className="px-5 pt-2 text-base text-muted-foreground">Loading versions…</Text>
    )
  ) : (
    <EmptyNote title="No versions yet">
      Each time your AI updates this app, the version shows up here.
    </EmptyNote>
  );

  return (
    <PageFrame title="Versions" appName={project?.name}>
      <FlashList<Deployment>
        data={versions ?? []}
        keyExtractor={(d) => d.id}
        extraData={[putBack.variables, download.variables, download.isPending]}
        renderItem={({ item: d }) => {
          const status =
            d.status === 'in_progress'
              ? { word: 'In progress', text: 'text-foreground' }
              : d.status === 'failed'
                ? { word: 'Failed', text: 'text-destructive' }
                : d.isCurrent
                  ? { word: 'Live', text: 'text-success-ink' }
                  : { word: 'Success', text: 'text-muted-foreground' };
          const busy = putBack.isPending && putBack.variables === d.id;
          return (
            <View className="gap-2 border-b border-border px-5 py-3">
              <View className="flex-row items-center gap-3">
                <Text className="font-mono text-base font-semibold text-foreground">
                  {d.version}
                </Text>
                <Text className={`text-sm font-medium ${status.text}`}>{status.word}</Text>
                <Text className="flex-1 text-right text-sm text-muted-foreground">
                  {relativeTime(d.createdAt)}
                </Text>
              </View>
              <Text className="text-sm text-muted-foreground" numberOfLines={1}>
                {[madeBy(d), d.appVersion].filter(Boolean).join(' · ')}
              </Text>
              {mayDownload && d.hasSource && !d.isCurrent ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={download.isPending}
                  onPress={() => download.mutate(d.id)}
                  className="min-h-[36px] justify-center self-start active:opacity-70"
                >
                  <Text className="text-sm font-medium text-foreground">
                    {download.isPending && download.variables === d.id
                      ? 'Getting the code…'
                      : `Download the code of ${d.version}`}
                  </Text>
                </Pressable>
              ) : null}
              {mayDeploy && redeployable.has(d.id) ? (
                <Button
                  variant="outline"
                  className="self-start"
                  busy={busy}
                  disabled={putBack.isPending}
                  onPress={() => ask(d)}
                >
                  {busy ? 'Putting it back…' : 'Put this version back'}
                </Button>
              ) : null}
            </View>
          );
        }}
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
    </PageFrame>
  );
}
