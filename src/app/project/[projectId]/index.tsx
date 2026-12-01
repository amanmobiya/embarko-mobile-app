import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';

import { capture } from '@/core/analytics/posthog';
import { previewsApi, projectsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { Notice } from '@/core/ui/Notice';
import { ChevronDown, ChevronLeft, RotateCw } from '@/core/ui/icons';
import { AppCover } from '@/features/app-detail/AppCover';
import { AppHeader } from '@/features/app-detail/AppHeader';
import { AppTabs, type AppTab } from '@/features/app-detail/AppTabs';
import { ActivityTab } from '@/features/app-detail/ActivityTab';
import { DetailsNotYours, DetailsTab } from '@/features/app-detail/DetailsTab';
import { MembersTab } from '@/features/app-detail/MembersTab';
import { useProject } from '@/features/app-detail/hooks';
import { LiveApp } from '@/features/app-detail/LiveApp';
import { PreviewNote, previewCoverLine } from '@/features/app-detail/PreviewNote';
import {
  forgetPreviews,
  usePreviewPick,
  usePreviews,
  useShownPreview,
} from '@/features/app-detail/previews';
import { useAppRights } from '@/features/app-detail/useAppRights';
import { APP } from '@/features/app-detail/strings';
import { appHost, appUrl } from '@/shared/site';
import { deployLimitLine } from '@/features/home/limits';
import { showsLive } from '@/shared/status';
import type { Project } from '@/shared/types';

/** How long the live app is kept after the screen is left, before it is dropped. */
const KEEP_AFTER_LEAVING_MS = 5_000;

/**
 * An app: one header and four tabs, App · Members · Activity · Details, as
 * on the web panel (hostnsoft AppScreen.tsx). App is the app itself, live
 * (CLAUDE.md §5, AppPeek.tsx). Everything technical is under Details.
 *
 * Words first: the name and state come from the list Home already has, so
 * they are on screen in the first frame. The live app loads over its cover.
 */
export default function AppScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const router = useSafeRouter();
  const { project, loading, error } = useProject(projectId);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!project) {
    return (
      <Missing onBack={back} line={loading ? null : error ? errorMessage(error) : APP.notFound} />
    );
  }
  return <OpenApp project={project} onBack={back} />;
}

function OpenApp({ project: p, onBack }: { project: Project; onBack: () => void }) {
  const router = useSafeRouter();
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  // A preview picked in the switcher takes the App tab: its own address,
  // under a note that it is not the live app.
  const previews = usePreviews(p);
  const shown = useShownPreview(p);
  const pick = usePreviewPick((s) => s.pick);
  const rights = useAppRights(p, shown);
  const mayDeploy = rights.canDeploy;
  // Details is the hosting: for whoever looks after the app.
  const looksAfter = rights.looksAfter;
  const [tab, setTab] = useState<AppTab>('app');
  const previewUp = !!shown && (shown.status === 'live' || shown.status === 'shipped');
  const address = shown ? shown.url : appUrl(p.slug);
  const host = shown ? shown.url.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : appHost(p.slug);

  // The live app failed to load here: the cover says so, with Open app in the header.
  const [failed, setFailed] = useState(false);
  // Bumped by ↻: remounts the live app.
  const [reloads, setReloads] = useState(0);
  // One WebView at a time, and only while it is being looked at: it is
  // dropped a few seconds after the App tab or this screen is left, and
  // loads again on return. A quick look at another tab keeps it.
  const [dropped, setDropped] = useState(false);
  const leaving = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keep = useCallback(() => {
    if (leaving.current) clearTimeout(leaving.current);
    leaving.current = null;
    setDropped(false);
  }, []);
  const dropSoon = useCallback(() => {
    if (leaving.current) clearTimeout(leaving.current);
    leaving.current = setTimeout(() => setDropped(true), KEEP_AFTER_LEAVING_MS);
  }, []);
  useFocusEffect(
    useCallback(() => {
      if (tab === 'app') keep();
      return dropSoon;
    }, [tab, keep, dropSoon]),
  );

  function changeTab(next: AppTab) {
    if (next === 'app') keep();
    else dropSoon();
    setTab(next);
  }

  const live = (shown ? previewUp : showsLive(p)) && !failed;
  const appDeployLimit = deployLimitLine(p.deployLimit, p.name, 'app');

  function openApp() {
    // Counted by the API, so the team can see whether apps get used.
    if (!shown) {
      projectsApi.opened(p.companyId, p.id);
      capture('app_opened', { app_id: p.id, where: 'app_page' });
    }
    void WebBrowser.openBrowserAsync(address).catch(() => {});
  }

  function copyAddress() {
    Clipboard.setStringAsync(address).then(
      () => toast.success(APP.addressCopied),
      () => toast.error(APP.addressNotCopied),
    );
  }

  function reload() {
    setFailed(false);
    setReloads((n) => n + 1);
  }

  const sheet = (
    name: 'menu' | 'deploy' | 'previews' | 'put-live' | 'ask-review',
    extra: Record<string, string> = {},
  ) =>
    router.push({
      pathname: `/project/[projectId]/${name}`,
      params: { projectId: p.id, ...extra },
    });

  const sayNotYet = () =>
    shown && companyId
      ? previewsApi.notYet(companyId, p.id, shown.id).then(
          () => {
            toast.success(`Said not yet to ${shown.name}`);
            forgetPreviews(companyId, p.id);
          },
          (e) => toast.error(errorMessage(e)),
        )
      : undefined;

  // The switcher is there when there is something to pick, or to start.
  const hasSwitcher = (previews?.length ?? 0) > 0 || rights.canPreview;
  // When the picked preview is gone (deleted, or put live elsewhere), show live.
  const pickedId = usePreviewPick((s) => s.picked[p.id]);
  useEffect(() => {
    if (pickedId && previews && !previews.some((r) => r.id === pickedId)) pick(p.id, null);
  }, [pickedId, previews, pick, p.id]);

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <AppHeader
        project={p}
        preview={shown ? { name: shown.name, strong: !(mayDeploy || rights.canAsk) } : null}
        onBack={onBack}
        onOpen={openApp}
        onMore={() => sheet('menu', shown ? { previewId: shown.id } : {})}
      />
      <AppTabs tab={tab} onChange={changeTab} showDetails={looksAfter} />
      {/* Out of deploys for today: said under the header, on every tab. */}
      {appDeployLimit ? (
        <View className="border-b border-border px-4 py-2">
          <Notice {...appDeployLimit} />
        </View>
      ) : null}

      {/* The App tab stays mounted under the others, so coming back to it
          does not start the app again. */}
      <View className="flex-1" style={tab === 'app' ? undefined : { display: 'none' }}>
        {/* Live, or one of the app's previews: one tap to switch. */}
        {hasSwitcher ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              shown ? `Preview: ${shown.name}. Switch` : 'Live. Switch to a preview'
            }
            onPress={() => sheet('previews')}
            className="h-10 flex-row items-center gap-2 border-b border-border px-4 active:bg-muted"
          >
            <Text className="flex-1 text-sm font-medium text-foreground" numberOfLines={1}>
              {shown
                ? `Preview: ${shown.name}`
                : (previews?.length ?? 0) > 0
                  ? `Live · ${previews!.length} ${previews!.length === 1 ? 'preview' : 'previews'}`
                  : 'Live'}
            </Text>
            <ChevronDown size={16} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
        {shown ? <PreviewNote row={shown} /> : null}
        {shown && (mayDeploy || rights.canAsk) && shown.status === 'live' ? (
          <View className="flex-row items-center gap-2 border-b border-border px-4 py-2">
            {mayDeploy ? (
              <Button className="flex-1" onPress={() => sheet('put-live', { previewId: shown.id })}>
                Put it live
              </Button>
            ) : shown.review?.status === 'ready' ? (
              <Text className="flex-1 text-sm text-muted-foreground">Review asked</Text>
            ) : (
              <Button
                className="flex-1"
                onPress={() => sheet('ask-review', { previewId: shown.id })}
              >
                Ask for a review
              </Button>
            )}
            {mayDeploy && shown.review?.status === 'ready' ? (
              <Button variant="outline" onPress={() => void sayNotYet()}>
                Not yet
              </Button>
            ) : null}
          </View>
        ) : null}

        {/* Which address this is. Tap it to copy; ↻ reloads a live app. */}
        <View className="h-9 flex-row items-center border-b border-border bg-elevated pl-4 pr-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${host}, ${APP.copyAddress}`}
            onPress={copyAddress}
            className="h-9 flex-1 justify-center active:opacity-70"
          >
            <Text className="font-mono text-xs text-muted-foreground" numberOfLines={1}>
              {host}
            </Text>
          </Pressable>
          {(shown ? previewUp : showsLive(p)) ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={APP.reload(p.name)}
              onPress={reload}
              className="h-9 w-11 items-center justify-center active:opacity-70"
            >
              <RotateCw size={15} color={colors.mutedForeground} />
            </Pressable>
          ) : null}
        </View>
        <View className="flex-1">
          {shown ? (
            <View className="flex-1 items-center justify-center gap-4 bg-background p-8">
              <Text
                className="text-center text-4xl font-extrabold text-foreground"
                numberOfLines={3}
              >
                {shown.name}
              </Text>
              <Text className="text-center text-base text-muted-foreground">
                {previewCoverLine(shown, failed)}
              </Text>
            </View>
          ) : (
            <AppCover
              project={p}
              failed={failed}
              mayDeploy={mayDeploy}
              onDeploy={() => sheet('deploy', { why: 'online' })}
            />
          )}
          {live && !dropped ? (
            <LiveApp
              key={`${shown?.id ?? 'live'}-${reloads}`}
              url={address}
              onFailed={() => setFailed(true)}
            />
          ) : null}
        </View>
      </View>

      {tab === 'members' ? <MembersTab project={p} /> : null}
      {tab === 'activity' ? (
        <ActivityTab project={p} looksAfter={looksAfter} mayFix={mayDeploy} />
      ) : null}
      {tab === 'details' ? (
        looksAfter ? (
          <DetailsTab project={p} mayAsk={mayDeploy} />
        ) : (
          <DetailsNotYours />
        )
      ) : null}
    </SafeAreaView>
  );
}

/** The app is still loading, or is not in this workspace. */
function Missing({ line, onBack }: { line: string | null; onBack: () => void }) {
  const colors = useColors();
  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="min-h-[52px] flex-row items-center border-b border-border pl-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={APP.backHome}
          hitSlop={8}
          onPress={onBack}
          className="h-11 w-11 items-center justify-center active:bg-muted"
        >
          <ChevronLeft color={colors.foreground} size={26} />
        </Pressable>
      </View>
      <View className="flex-1 items-center justify-center gap-4 px-8">
        <Text className="text-center text-base text-muted-foreground">{line ?? APP.opening}</Text>
        {line ? (
          <Button variant="outline" onPress={onBack}>
            {APP.backHome}
          </Button>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
