import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { toast } from 'sonner-native';

import { showcaseApi } from '@/core/api/endpoints';
import { errorMessage, HnsError } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { useCopyPrompt } from '@/core/prompt/useCopyPrompt';
import { keys } from '@/core/query/keys';
import { queryClient, STALE } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { PromptButton } from '@/core/ui/PromptButton';
import { PageFrame } from '@/features/app-detail/PageFrame';
import { useProjects } from '@/features/home/useProjects';
import { copyText, listingUrl, pageUrl } from '@/features/showcase/share';
import { showcaseListPrompt, showcasePageUpdatePrompt } from '@/shared/showcasePrompt';
import { SITE_HOST } from '@/shared/site';
import type { Project, ShowcaseCollectionDetail, ShowcaseListing } from '@/shared/types';

/**
 * One showcase page, to look after (after the web panel's manage page).
 *
 * An event page: share it, invite participants with a prompt their AI
 * follows, review the apps that arrive, hide or remove one. The Embarko
 * Showcase: which of your workspace's apps are in the public gallery.
 *
 * Listing an app is a prompt, not a form: the member's AI fills in the
 * details and lists it (hostnsoft CLAUDE.md §8).
 */
export default function ShowcasePageScreen() {
  const { collectionId } = useLocalSearchParams<{ collectionId: string }>();
  const router = useSafeRouter();
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const { can } = usePermissions();
  const canOrganise = can('workspace.manage');
  const projects = useProjects().data;
  const key = keys.showcasePage(companyId ?? 'none', collectionId);
  const [includeCode, setIncludeCode] = useState(false);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [pageError, setPageError] = useState<string | null>(null);

  const {
    data: page,
    isError,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: key,
    queryFn: () => showcaseApi.getCollection(companyId as string, collectionId),
    enabled: !!companyId,
    staleTime: STALE.list,
  });
  const reload = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: key }),
      queryClient.invalidateQueries({ queryKey: keys.showcasePages(companyId ?? 'none') }),
    ]);
  const patch = (fn: (p: ShowcaseCollectionDetail) => ShowcaseCollectionDetail) =>
    queryClient.setQueryData<ShowcaseCollectionDetail>(key, (p) => (p ? fn(p) : p));

  const review = useMutation({
    mutationFn: (v: { l: ShowcaseListing; approve: boolean; reason?: string }) =>
      v.approve
        ? showcaseApi.approveListing(companyId as string, collectionId, v.l.id)
        : showcaseApi.rejectListing(companyId as string, collectionId, v.l.id, v.reason),
    onSuccess: (_, v) => {
      toast.success(v.approve ? `${v.l.name} is on the page.` : `${v.l.name} turned down.`);
      setRejecting(null);
      setReason('');
    },
    onError: (e, v) =>
      toast.error(
        e instanceof HnsError && e.status === 409
          ? `${v.l.name} was already reviewed.`
          : `Couldn’t ${v.approve ? 'approve' : 'reject'} ${v.l.name}. Try again.`,
      ),
    onSettled: reload,
  });
  const hide = useMutation({
    mutationFn: (l: ShowcaseListing) =>
      showcaseApi.setListingPrivate(companyId as string, collectionId, l.id, !l.isPrivate),
    onMutate: (l) =>
      patch((p) => ({
        ...p,
        projects: p.projects.map((x) => (x.id === l.id ? { ...x, isPrivate: !l.isPrivate } : x)),
      })),
    onError: (_, l) =>
      toast.error(
        l.isPrivate ? `Couldn’t show ${l.name}. Try again.` : `Couldn’t hide ${l.name}. Try again.`,
      ),
    onSettled: reload,
  });
  const remove = useMutation({
    mutationFn: (l: ShowcaseListing) =>
      showcaseApi.removeListing(companyId as string, collectionId, l.id),
    onSuccess: (_, l) =>
      toast.success(
        `${l.name} removed from ${page?.type === 'event' ? page.title : 'Embarko Showcase'}.`,
      ),
    onError: (_, l) => toast.error(`Couldn’t remove ${l.name}. Try again.`),
    onSettled: reload,
  });
  const autoApprove = useMutation({
    mutationFn: (next: boolean) =>
      showcaseApi.setAutoApprove(companyId as string, collectionId, next),
    onSuccess: (updated, next) => {
      patch((p) => ({ ...p, autoApprove: updated.autoApprove }));
      toast.success(
        next ? 'New apps go on the page at once.' : 'New apps now wait for your approval.',
      );
    },
    onError: () => toast.error('Couldn’t save. Try again.'),
  });
  const removePage = useMutation({
    mutationFn: () => showcaseApi.removeCollection(companyId as string, collectionId),
    onSuccess: () => {
      toast.success(`${page?.title ?? 'The page'} removed.`);
      void queryClient.invalidateQueries({ queryKey: keys.showcasePages(companyId ?? 'none') });
      router.back();
    },
    onError: (e) =>
      setPageError(
        e instanceof HnsError && e.code === 'SHOWCASE_COLLECTION_NOT_EMPTY'
          ? 'Someone just added an app, so this page can’t be removed.'
          : `Couldn’t remove ${page?.title ?? 'the page'}. Try again.`,
      ),
  });

  if (!page) {
    return (
      <PageFrame title="Showcase">
        <Text
          accessibilityRole={isError ? 'alert' : undefined}
          className={`px-5 pt-4 text-base ${isError ? 'text-destructive' : 'text-muted-foreground'}`}
        >
          {isError ? errorMessage(error) : 'Loading the page…'}
        </Text>
      </PageFrame>
    );
  }

  const isEvent = page.type === 'event';
  const url = pageUrl(page);
  const title = isEvent ? page.title : 'Embarko Showcase';
  // On an event page the organiser decides; in the public gallery, whoever can change the app.
  const canChange = (l: ShowcaseListing) =>
    isEvent ? canOrganise : can('app.settings', l.projectId);
  const waiting = page.projects.filter((l) => l.status === 'pending');
  const live = page.projects.filter((l) => l.status === 'approved');
  const turnedDown = page.projects.filter((l) => l.status === 'rejected');
  const listed = new Set(page.projects.map((l) => l.projectId));
  const notListed = (projects ?? []).filter((p) => !listed.has(p.id) && can('app.settings', p.id));
  const code = isEvent && !page.autoApprove && canOrganise ? (page.submitCode ?? null) : null;

  function askRemove(l: ShowcaseListing) {
    confirm({
      title: `Remove ${l.name} from this page?`,
      body: isEvent
        ? `It comes off ${page!.title} straight away. The app itself stays live, and ${l.creatorName} can add it again.`
        : 'It comes off Embarko Showcase and its Showcase page goes away. The app itself stays live. You can list it again any time.',
      cta: 'Remove',
      destructive: true,
      dismiss: 'Keep it',
      onConfirm: () => remove.mutate(l),
    });
  }

  return (
    <PageFrame title={title}>
      <ScrollView
        contentContainerClassName="gap-6 px-5 pb-12 pt-4"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={colors.mutedForeground}
          />
        }
      >
        {page.intro ? <Text className="text-base text-muted-foreground">{page.intro}</Text> : null}

        <View className="gap-2">
          <Text className="font-mono text-sm text-muted-foreground" selectable>
            {url.replace(/^https:\/\//, '')}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Button
              onPress={() => void Share.share({ message: `${title}: ${url}` }).catch(() => {})}
            >
              Share page
            </Button>
            <Button variant="outline" onPress={() => void copyText(url, 'Link copied.')}>
              Copy link
            </Button>
            <Button
              variant="ghost"
              onPress={() => void WebBrowser.openBrowserAsync(url).catch(() => {})}
            >
              Open
            </Button>
          </View>
        </View>

        {pageError ? (
          <Text accessibilityRole="alert" className="text-base text-destructive">
            {pageError}
          </Text>
        ) : null}

        {isEvent && canOrganise ? (
          <View className="gap-3 border border-border bg-card p-4">
            <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
              Invite participants
            </Text>
            <Text className="text-base text-muted-foreground">
              Send participants a prompt. Their AI adds the app for them.
            </Text>
            <View className="flex-row items-center gap-3">
              <Switch
                accessibilityLabel="Put new apps on the page at once"
                value={!!page.autoApprove}
                disabled={autoApprove.isPending}
                onValueChange={(next) => autoApprove.mutate(next)}
              />
              <Text className="flex-1 text-base text-foreground">
                Put new apps on the page at once
              </Text>
            </View>
            {code ? (
              <>
                <Text className="text-sm text-muted-foreground">
                  Apps sent with code <Text className="font-mono text-foreground">{code}</Text> skip
                  review.
                </Text>
                <View className="flex-row items-center gap-3">
                  <Switch
                    accessibilityLabel="Add the code to the prompt"
                    value={includeCode}
                    onValueChange={setIncludeCode}
                  />
                  <Text className="flex-1 text-base text-foreground">
                    Add the code to the prompt
                  </Text>
                </View>
              </>
            ) : null}
            <Button
              className="self-start"
              onPress={() =>
                void Share.share({
                  message: showcaseListPrompt(
                    { slug: page.slug, title: page.title, type: 'event' },
                    null,
                    includeCode ? code : null,
                  ),
                }).catch(() => {})
              }
            >
              Share prompt to add app
            </Button>
          </View>
        ) : null}

        {waiting.length > 0 ? (
          <Section title="Waiting for your review">
            <Text className="text-base text-muted-foreground">
              Apps sent without the code wait for your review. Approve to put them on the page.
            </Text>
            <View className="border border-border bg-card">
              {waiting.map((l, i) => (
                <View key={l.id} className={`gap-2 p-3 ${i > 0 ? 'border-t border-border' : ''}`}>
                  <ListingWords listing={l} />
                  {canOrganise ? (
                    rejecting === l.id ? (
                      <View className="gap-2">
                        <Text className="text-sm text-muted-foreground">
                          {l.creatorName} sees this in their panel and can submit again.
                        </Text>
                        <TextInput
                          value={reason}
                          onChangeText={setReason}
                          placeholder="Reason (optional)"
                          placeholderTextColor={colors.mutedForeground}
                          accessibilityLabel="Reason (optional)"
                          maxLength={500}
                          multiline
                          textAlignVertical="top"
                          className="min-h-[72px] border border-input bg-background p-3 text-base text-foreground"
                        />
                        <View className="flex-row gap-2">
                          <Button
                            busy={review.isPending}
                            onPress={() =>
                              review.mutate({
                                l,
                                approve: false,
                                reason: reason.trim() || undefined,
                              })
                            }
                          >
                            Reject
                          </Button>
                          <Button variant="ghost" onPress={() => setRejecting(null)}>
                            Keep waiting
                          </Button>
                        </View>
                      </View>
                    ) : (
                      <View className="flex-row gap-2">
                        <Button
                          disabled={review.isPending}
                          onPress={() => review.mutate({ l, approve: true })}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="ghost"
                          disabled={review.isPending}
                          onPress={() => {
                            setReason('');
                            setRejecting(l.id);
                          }}
                        >
                          Reject
                        </Button>
                      </View>
                    )
                  ) : null}
                </View>
              ))}
            </View>
          </Section>
        ) : null}

        <Section title={isEvent ? 'Apps on this page' : 'Your apps on Embarko Showcase'}>
          {live.length === 0 ? (
            <Text className="text-base text-muted-foreground">
              {isEvent ? 'No apps yet.' : 'None of your apps are on Embarko Showcase yet.'}
            </Text>
          ) : (
            <View className="border border-border bg-card">
              {live.map((l, i) => (
                <View key={l.id} className={`gap-2 p-3 ${i > 0 ? 'border-t border-border' : ''}`}>
                  <ListingWords listing={l} hidden={l.isPrivate} />
                  <View className="flex-row flex-wrap gap-x-5">
                    <Quiet
                      label="Open"
                      onPress={() =>
                        void WebBrowser.openBrowserAsync(listingUrl(l.slug)).catch(() => {})
                      }
                    />
                    {canChange(l) ? (
                      <>
                        {isEvent ? (
                          <Quiet
                            label={l.isPrivate ? 'Show on the page' : 'Hide from the page'}
                            onPress={() => hide.mutate(l)}
                          />
                        ) : null}
                        <Quiet label="Remove" danger onPress={() => askRemove(l)} />
                      </>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          )}
        </Section>

        {turnedDown.length > 0 ? (
          <Section title="Turned down">
            <View className="border border-border">
              {turnedDown.map((l, i) => (
                <View key={l.id} className={`gap-1 p-3 ${i > 0 ? 'border-t border-border' : ''}`}>
                  <ListingWords listing={l} />
                  {l.rejectionReason ? (
                    <Text className="text-sm text-muted-foreground">“{l.rejectionReason}”</Text>
                  ) : null}
                </View>
              ))}
            </View>
          </Section>
        ) : null}

        {notListed.length > 0 ? (
          <Section title={isEvent ? 'Your apps not on this page' : 'Not on Showcase yet'}>
            <View className="border border-border bg-card">
              {notListed.map((p, i) => (
                <ListIt key={p.id} project={p} page={page} first={i === 0} code={code} />
              ))}
            </View>
          </Section>
        ) : null}

        {canOrganise && isEvent ? (
          <View className="gap-3 border-t border-border pt-5">
            <EditWithAi slug={page.slug} title={page.title} />
            {page.counts.total === 0 ? (
              <Quiet
                label="Remove page"
                danger
                onPress={() =>
                  confirm({
                    title: `Remove ${page.title}?`,
                    body: `Its link, posters and QR codes stop working, and someone else could take ${SITE_HOST}/showcase/${page.slug}.`,
                    cta: 'Remove page',
                    destructive: true,
                    dismiss: 'Keep it',
                    onConfirm: () => {
                      setPageError(null);
                      removePage.mutate();
                    },
                  })
                }
              />
            ) : (
              <Text className="text-sm text-muted-foreground">
                To remove this page, remove its apps first.
              </Text>
            )}
          </View>
        ) : null}
      </ScrollView>
    </PageFrame>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
        {title}
      </Text>
      {children}
    </View>
  );
}

function ListingWords({
  listing: l,
  hidden = false,
}: {
  listing: ShowcaseListing;
  hidden?: boolean;
}) {
  return (
    <View className="gap-0.5">
      <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
        {l.name}
        {hidden ? <Text className="font-normal text-muted-foreground"> · Hidden</Text> : null}
      </Text>
      {l.tagline ? (
        <Text className="text-sm text-muted-foreground" numberOfLines={2}>
          {l.tagline}
        </Text>
      ) : null}
      <Text className="text-xs text-muted-foreground">By {l.creatorName}</Text>
    </View>
  );
}

/** One of your apps that isn't on this page: a prompt your AI follows to list it. */
function ListIt({
  project: p,
  page,
  first,
  code,
}: {
  project: Project;
  page: ShowcaseCollectionDetail;
  first: boolean;
  code: string | null;
}) {
  const prompt = useCopyPrompt({
    build: () =>
      showcaseListPrompt({ slug: page.slug, title: page.title, type: page.type }, p.slug, code),
  });
  return (
    <View className={`gap-2 p-3 ${first ? '' : 'border-t border-border'}`}>
      <Text className="text-base text-foreground" numberOfLines={1}>
        {p.name}
      </Text>
      <PromptButton
        phase={prompt.phase}
        label="List it with your AI"
        copiedLabel="Paste in your AI"
        onPress={() => void prompt.copy()}
        className="min-h-[40px] self-start"
      />
    </View>
  );
}

function EditWithAi({ slug, title }: { slug: string; title: string }) {
  const prompt = useCopyPrompt({ build: () => showcasePageUpdatePrompt({ slug, title }) });
  return (
    <View className="gap-2">
      <Text className="text-sm text-muted-foreground">
        To change this page’s name, words or look: copy a prompt, paste it in your AI and say what
        should change.
      </Text>
      <PromptButton
        phase={prompt.phase}
        label="Edit this page with your AI"
        copiedLabel="Paste in your AI"
        onPress={() => void prompt.copy()}
        className="self-start"
      />
    </View>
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
      className="min-h-[40px] justify-center self-start active:opacity-70"
    >
      <Text className={`text-sm font-medium ${danger ? 'text-destructive' : 'text-foreground'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
