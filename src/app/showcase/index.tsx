import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { toast } from 'sonner-native';

import { showcaseApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { keys } from '@/core/query/keys';
import { queryClient, STALE } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { ChevronRight } from '@/core/ui/icons';
import { PageFrame } from '@/features/app-detail/PageFrame';
import { appCount, pageUrl } from '@/features/showcase/share';
import type { ShowcaseCollection, ShowcaseListing } from '@/shared/types';

const STATUS = { pending: 'Waiting for review', approved: 'On the page', rejected: 'Turned down' };

/**
 * Showcase: pages that show off apps (after the web panel's Showcase tab).
 * Two kinds: the Embarko Showcase, the public gallery every workspace can
 * list on, and event pages made here for a hackathon, class or demo day.
 *
 * Opening a row goes to that page's own screen; everything you can do to a
 * page lives there, so this list stays a list.
 */
export default function ShowcaseScreen() {
  const router = useSafeRouter();
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const canCreate = usePermissions().can('workspace.manage');
  const on = !!companyId;

  const pages = useQuery({
    queryKey: keys.showcasePages(companyId ?? 'none'),
    queryFn: () => showcaseApi.listCollections(companyId as string),
    enabled: on,
    staleTime: STALE.list,
  });
  // Left out when it can't be read: the pages above are still right.
  const mine = useQuery({
    queryKey: keys.showcaseMine(companyId ?? 'none'),
    queryFn: () => showcaseApi.listMySubmissions(companyId as string),
    enabled: on,
    staleTime: STALE.list,
    retry: false,
  });

  const withdraw = useMutation({
    mutationFn: (l: ShowcaseListing) => showcaseApi.withdraw(companyId as string, l.id),
    onSuccess: (_, l) => {
      toast.success(`${l.name} removed from ${l.collection.title}.`);
      return queryClient.invalidateQueries({ queryKey: keys.showcaseMine(companyId ?? 'none') });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const owned = new Set((pages.data ?? []).map((c) => c.id));
  // Your apps on pages other workspaces run.
  const elsewhere = (mine.data ?? []).filter((l) => !owned.has(l.collectionId));
  const hasEvent = (pages.data ?? []).some((c) => c.type === 'event');

  return (
    <PageFrame title="Showcase">
      <ScrollView
        contentContainerClassName="gap-6 px-5 pb-12 pt-4"
        refreshControl={
          <RefreshControl
            refreshing={pages.isRefetching}
            onRefresh={() => {
              void pages.refetch();
              void mine.refetch();
            }}
            tintColor={colors.mutedForeground}
          />
        }
      >
        <Text className="text-base text-muted-foreground">
          Pages that show off apps. Make one for your hackathon, class or demo day.
        </Text>

        {!pages.data ? (
          pages.isError ? (
            <View className="gap-3">
              <Text accessibilityRole="alert" className="text-base text-destructive">
                {errorMessage(pages.error)}
              </Text>
              <Button variant="outline" className="self-start" onPress={() => void pages.refetch()}>
                Try again
              </Button>
            </View>
          ) : (
            <Text className="text-base text-muted-foreground">Loading showcase pages…</Text>
          )
        ) : (
          <>
            <Group label="Your showcase pages">
              {pages.data.length === 0 ? (
                <Text className="p-3 text-base text-muted-foreground">
                  Embarko Showcase is getting ready. Check back in a minute.
                </Text>
              ) : null}
              {pages.data.map((c, i) => (
                <PageRow
                  key={c.id}
                  page={c}
                  first={i === 0}
                  onOpen={() =>
                    router.push({
                      pathname: '/showcase/[collectionId]',
                      params: { collectionId: c.id },
                    })
                  }
                />
              ))}
            </Group>

            {canCreate ? (
              <View className="gap-3 bg-card p-4">
                <Text className="text-base font-semibold text-foreground">
                  {hasEvent ? 'Another event?' : 'Running a hackathon or demo day?'}
                </Text>
                <Text className="text-base text-muted-foreground">
                  Create a showcase page. Everyone’s apps live on one link.
                </Text>
                <Button className="self-start" onPress={() => router.push('/showcase/new')}>
                  Create a showcase page
                </Button>
              </View>
            ) : null}

            {elsewhere.length > 0 ? (
              <Group label="Your apps on other showcase pages">
                {elsewhere.map((l, i) => (
                  <View key={l.id} className={`gap-1 p-3 ${i > 0 ? 'border-t border-border' : ''}`}>
                    <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
                      {l.name}
                    </Text>
                    <Text className="text-sm text-muted-foreground">
                      {l.collection.title} · {STATUS[l.status] ?? l.status}
                    </Text>
                    {l.status === 'rejected' && l.rejectionReason ? (
                      <Text className="text-sm text-muted-foreground">“{l.rejectionReason}”</Text>
                    ) : null}
                    <View className="flex-row gap-5">
                      <Quiet
                        label="Open page"
                        onPress={() =>
                          void WebBrowser.openBrowserAsync(pageUrl(l.collection)).catch(() => {})
                        }
                      />
                      <Quiet
                        label="Take it off"
                        danger
                        onPress={() =>
                          confirm({
                            title: `Remove ${l.name} from this page?`,
                            body: `It comes off ${l.collection.title} straight away. You can add it again any time.`,
                            cta: 'Remove',
                            destructive: true,
                            dismiss: 'Keep it',
                            onConfirm: () => withdraw.mutate(l),
                          })
                        }
                      />
                    </View>
                  </View>
                ))}
              </Group>
            ) : null}
          </>
        )}
      </ScrollView>
    </PageFrame>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold uppercase text-faint">{label}</Text>
      <View className="border border-border bg-card">{children}</View>
    </View>
  );
}

function PageRow({
  page: c,
  first,
  onOpen,
}: {
  page: ShowcaseCollection;
  first: boolean;
  onOpen: () => void;
}) {
  const colors = useColors();
  const isPublic = c.type === 'public';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      className={`min-h-[64px] flex-row items-center gap-3 p-3 active:bg-muted ${
        first ? '' : 'border-t border-border'
      }`}
    >
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
          {isPublic ? 'Embarko Showcase' : c.title}
        </Text>
        <Text className="text-sm text-muted-foreground" numberOfLines={1}>
          {isPublic
            ? 'Your workspace’s apps in the public gallery'
            : appCount(c.counts.publicCount)}
        </Text>
      </View>
      {c.counts.pending > 0 ? (
        <Text className="text-sm font-medium text-success-ink">{c.counts.pending} waiting</Text>
      ) : null}
      <ChevronRight size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

function Quiet({
  label,
  danger = false,
  onPress,
}: {
  label: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={6}
      onPress={onPress}
      className="min-h-[40px] justify-center active:opacity-70"
    >
      <Text className={`text-sm font-medium ${danger ? 'text-destructive' : 'text-foreground'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
