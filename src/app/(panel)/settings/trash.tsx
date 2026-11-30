import { FlashList } from '@shopify/flash-list';
import { useMutation, useQuery } from '@tanstack/react-query';
import { RefreshControl, Text, View } from 'react-native';
import { toast } from 'sonner-native';

import { projectsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { invalidate } from '@/core/query/invalidate';
import { keys } from '@/core/query/keys';
import { queryClient, STALE } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { ErrorLine, PageFrame } from '@/features/app-detail/PageFrame';
import { inDays, TRASH_DAYS } from '@/features/settings/trash';
import { relativeTime } from '@/shared/format';
import type { Project } from '@/shared/types';

/**
 * Trash: apps moved out of the list, kept for 30 days (after the web panel's
 * Trash page). Restore one, or delete it for good.
 */
export default function TrashPage() {
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const { can } = usePermissions();
  const key = keys.trash(companyId ?? 'none');

  const {
    data: rows,
    isError,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: key,
    queryFn: () => projectsApi.listTrash(companyId as string),
    enabled: !!companyId,
    staleTime: STALE.list,
  });
  const gone = (id: string) =>
    queryClient.setQueryData<Project[]>(key, (list) => (list ?? []).filter((p) => p.id !== id));

  const restore = useMutation({
    mutationFn: (p: Project) => projectsApi.restore(companyId as string, p.id),
    onSuccess: (back, p) => {
      toast.success(`${p.name} is back`, {
        description:
          back.started === false ? 'It starts on its next visit.' : 'Live at the same address.',
      });
      gone(p.id);
      if (companyId) void invalidate.projects(companyId);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (p: Project) => projectsApi.remove(companyId as string, p.id),
    onSuccess: (_, p) => {
      toast.success(`${p.name} deleted`);
      gone(p.id);
    },
    onError: (e, p) => toast.error(`${p.name} is still in Trash`, { description: errorMessage(e) }),
  });

  function askDelete(p: Project) {
    confirm({
      title: `Delete ${p.name} for good?`,
      body: 'Its data, files and address go now, and it can’t be restored.',
      cta: 'Delete for good',
      destructive: true,
      onConfirm: () => remove.mutate(p),
    });
  }

  const busy = restore.isPending || remove.isPending;

  return (
    <PageFrame title="Trash">
      <FlashList<Project>
        data={rows ?? []}
        keyExtractor={(p) => p.id}
        extraData={busy}
        ListHeaderComponent={
          <Text className="px-5 pb-2 pt-4 text-base text-muted-foreground">
            Apps here are kept for {TRASH_DAYS} days, then deleted for good.
          </Text>
        }
        ListEmptyComponent={
          !rows ? (
            isError ? (
              <ErrorLine>{errorMessage(error)}</ErrorLine>
            ) : (
              <Text className="px-5 pt-2 text-base text-muted-foreground">Loading Trash…</Text>
            )
          ) : (
            <Text className="px-5 pt-2 text-base text-muted-foreground">Trash is empty.</Text>
          )
        }
        renderItem={({ item: p }) => (
          <View className="gap-2 border-b border-border px-5 py-3">
            <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
              {p.name}
            </Text>
            <Text className="text-sm text-muted-foreground">
              Moved to Trash {p.trashedAt ? relativeTime(p.trashedAt) : ''}
              {p.trashedByName ? ` by ${p.trashedByName.split(' ')[0]}` : ''}
              {p.purgeAt ? ` · deleted for good ${inDays(p.purgeAt)}` : ''}
            </Text>
            <View className="flex-row gap-2">
              {can('app.deploy', p.id) ? (
                <Button
                  busy={restore.isPending && restore.variables?.id === p.id}
                  disabled={busy}
                  onPress={() => restore.mutate(p)}
                >
                  Restore
                </Button>
              ) : null}
              {can('app.delete', p.id) ? (
                <Button variant="ghost" disabled={busy} onPress={() => askDelete(p)}>
                  Delete for good
                </Button>
              ) : null}
            </View>
          </View>
        )}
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
