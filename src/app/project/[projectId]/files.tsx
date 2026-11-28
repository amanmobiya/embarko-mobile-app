import { FlashList } from '@shopify/flash-list';
import { useMutation, useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { toast } from 'sonner-native';

import { filesApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { keys } from '@/core/query/keys';
import { STALE } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { useAppCan, useProject } from '@/features/app-detail/hooks';
import { EmptyNote, ErrorLine, PageFrame } from '@/features/app-detail/PageFrame';
import { formatBytes, relativeTime } from '@/shared/format';
import type { StoredFile } from '@/shared/types';

/**
 * Files: every file the app has stored, each with its own link, and how much
 * of the app's and the workspace's allowance is used (after the web panel's
 * Files page).
 *
 * Reading only. On the web, uploading and deleting a file go through the
 * website's own server, which the app does not call. Replacing the upload key
 * is an API call, so it is here.
 */
export default function FilesPage() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const { project } = useProject(projectId);
  const canEdit = useAppCan(projectId)('app.settings');
  const [notice, setNotice] = useState<string | null>(null);
  const on = !!companyId;

  const files = useQuery({
    queryKey: keys.files(companyId ?? 'none', projectId),
    queryFn: () => filesApi.list(companyId as string, projectId),
    enabled: on,
    staleTime: STALE.list,
  });
  const usage = useQuery({
    queryKey: [...keys.files(companyId ?? 'none', projectId), 'usage'],
    queryFn: () => filesApi.usage(companyId as string, projectId),
    enabled: on,
    staleTime: STALE.list,
  });

  const replaceKey = useMutation({
    mutationFn: () => filesApi.rotateToken(companyId as string, projectId),
    onSuccess: () => setNotice('Upload key replaced. The app is restarting with the new one.'),
  });

  function askReplaceKey() {
    confirm({
      title: 'Replace the upload key?',
      body: 'The app gets a new upload key and restarts with it. Anything else still using the old key can no longer upload.',
      cta: 'Replace key',
      destructive: true,
      onConfirm: () => {
        setNotice(null);
        replaceKey.mutate();
      },
    });
  }

  function copyLink(f: StoredFile) {
    Clipboard.setStringAsync(f.url).then(
      () => toast.success('Copied'),
      () => toast.error('Couldn’t copy the link'),
    );
  }

  const header = (
    <View className="gap-4 px-5 pb-3 pt-4">
      {usage.data ? (
        <View className="gap-3">
          <UsageBar label="This app" used={usage.data.used} quota={usage.data.quota} />
          <UsageBar
            label="Workspace"
            used={usage.data.workspaceUsed}
            quota={usage.data.workspaceQuota}
          />
        </View>
      ) : null}
      {notice ? <Text className="text-sm text-muted-foreground">{notice}</Text> : null}
      {replaceKey.isError ? (
        <Text accessibilityRole="alert" className="text-sm text-destructive">
          {errorMessage(replaceKey.error)}
        </Text>
      ) : null}
      {/* A static site has nothing running to use a key. */}
      {canEdit && project?.kind === 'service' ? (
        <Button
          variant="outline"
          className="self-start"
          busy={replaceKey.isPending}
          onPress={askReplaceKey}
        >
          Replace the upload key
        </Button>
      ) : null}
    </View>
  );

  const empty = !files.data ? (
    files.isError ? (
      <ErrorLine>{errorMessage(files.error)}</ErrorLine>
    ) : (
      <Text className="px-5 text-base text-muted-foreground">Loading files…</Text>
    )
  ) : (
    <EmptyNote title="No files yet">This app has none stored.</EmptyNote>
  );

  return (
    <PageFrame title="Files" appName={project?.name}>
      <FlashList<StoredFile>
        data={files.data ?? []}
        keyExtractor={(f) => f.id}
        renderItem={({ item: f }) => (
          <View className="gap-1 border-b border-border px-5 py-3">
            <Pressable
              accessibilityRole="link"
              onPress={() => void WebBrowser.openBrowserAsync(f.url).catch(() => {})}
              className="active:opacity-70"
            >
              <Text className="text-base text-foreground underline" numberOfLines={1}>
                {f.filename}
              </Text>
            </Pressable>
            <View className="flex-row items-center gap-3">
              <Text className="flex-1 text-sm text-muted-foreground">
                {formatBytes(f.sizeBytes)} · {relativeTime(f.createdAt)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Copy link to ${f.filename}`}
                hitSlop={10}
                onPress={() => copyLink(f)}
                className="min-h-[36px] justify-center active:opacity-70"
              >
                <Text className="text-sm font-medium text-foreground">Copy link</Text>
              </Pressable>
            </View>
          </View>
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={files.isRefetching}
            onRefresh={() => {
              void files.refetch();
              void usage.refetch();
            }}
            tintColor={colors.mutedForeground}
          />
        }
      />
    </PageFrame>
  );
}

/** How much of an allowance is used. Both numbers come from the API as they are. */
function UsageBar({ label, used, quota }: { label: string; used: number; quota: number }) {
  const pct = quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 0;
  return (
    <View accessible accessibilityLabel={`${label} storage used: ${pct} percent`}>
      <View className="flex-row justify-between">
        <Text className="text-sm font-medium text-foreground">{label}</Text>
        <Text className="font-mono text-sm text-faint">
          {formatBytes(used)} / {formatBytes(quota)}
        </Text>
      </View>
      <View className="mt-1.5 h-1.5 overflow-hidden bg-elevated">
        <View
          className={`h-full ${pct >= 90 ? 'bg-destructive' : 'bg-foreground'}`}
          style={{ width: `${pct}%` }}
        />
      </View>
    </View>
  );
}
