import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import type { ComponentType } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';

import { previewsApi, projectsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { invalidate } from '@/core/query/invalidate';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { ArrowLeftRight, Copy, RotateCw, Sparkles, Trash2 } from '@/core/ui/icons';
import { useProject } from '@/features/app-detail/hooks';
import { forgetPreviews, usePreviewPick, usePreviews } from '@/features/app-detail/previews';
import { APP } from '@/features/app-detail/strings';
import { useAppRights } from '@/features/app-detail/useAppRights';
import { appUrl } from '@/shared/site';
import type { Project } from '@/shared/types';

/** Whether the API has the Trash for this app (an older API has no such field). */
const canTrash = (p: Project) => 'trashedAt' in p && !p.trashedAt && !p.isOrphan;

/**
 * ⋯ on an app: what the header has no room for (after the web panel's menus
 * in AppScreen.tsx). For live: Update with your AI (or Make a change), Copy
 * address, Move to Trash. For a preview: Copy its address, Back to live,
 * Bring in live's changes, Not yet, Delete preview. Members, Activity and
 * Details are the app's tabs, not rows here.
 */
export default function AppMenuSheet() {
  const { projectId, previewId } = useLocalSearchParams<{
    projectId: string;
    previewId?: string;
  }>();
  const router = useSafeRouter();
  const insets = useSafeAreaInsets();
  const companyId = useSession((s) => s.activeCompanyId);
  const { project: p } = useProject(projectId);
  const row = usePreviews(p)?.find((r) => r.id === previewId) ?? null;
  const pick = usePreviewPick((s) => s.pick);
  const rights = useAppRights(p ?? ({ id: projectId } as Project), row);

  if (!p) return <View className="h-24 bg-card" />;

  function copy(address: string) {
    Clipboard.setStringAsync(address).then(
      () => toast.success(APP.addressCopied),
      () => toast.error(APP.addressNotCopied),
    );
    router.back();
  }

  const to = (name: 'deploy' | 'put-live', params: Record<string, string>) =>
    router.replace({ pathname: `/project/[projectId]/${name}`, params: { projectId, ...params } });

  function askTrash(app: Project) {
    confirm({
      title: `Move ${app.name} to Trash?`,
      body: 'It leaves the list and visitors see that it’s in the Trash. Everything is kept, and anyone who can change it can restore it for 30 days. Then it’s deleted for good.',
      cta: 'Move to Trash',
      destructive: true,
      onConfirm: () => {
        if (!companyId) return;
        projectsApi.trash(companyId, app.id).then(
          () => {
            toast.success(`${app.name} moved to Trash`, {
              action: {
                label: 'Undo',
                onClick: () =>
                  void projectsApi.restore(companyId, app.id).then(
                    () => {
                      toast.success(`${app.name} is back on your list`);
                      void invalidate.projects(companyId);
                    },
                    (e) => toast.error(errorMessage(e)),
                  ),
              },
            });
            void invalidate.projects(companyId);
            router.dismissTo('/');
          },
          (e) => toast.error(errorMessage(e)),
        );
      },
    });
  }

  function askDeletePreview() {
    if (!row || !companyId) return;
    confirm({
      title: `Delete ${row.name}?`,
      body: 'The preview, its address and anything typed into it go. Live is not touched.',
      cta: 'Delete preview',
      destructive: true,
      onConfirm: () =>
        previewsApi.remove(companyId, projectId, row.id).then(
          () => {
            toast.success(`${row.name} deleted`);
            pick(projectId, null);
            forgetPreviews(companyId, projectId);
            router.back();
          },
          (e) => toast.error(errorMessage(e)),
        ),
    });
  }

  return (
    <View className="bg-card pt-7" style={{ paddingBottom: insets.bottom + 16 }}>
      <Text className="px-5 pb-2 text-sm font-semibold text-faint" numberOfLines={1}>
        {row ? `Preview: ${row.name}` : p.name}
      </Text>

      {row ? (
        <>
          <Row icon={Copy} label="Copy the preview’s address" onPress={() => copy(row.url)} />
          <Row
            icon={ArrowLeftRight}
            label="Back to live"
            onPress={() => {
              pick(projectId, null);
              router.back();
            }}
          />
          {!p.trashedAt && (rights.canDeploy || row.mine) && row.status === 'live' ? (
            <Row
              icon={RotateCw}
              label="Bring in live’s changes"
              onPress={() => to('put-live', { previewId: row.id, start: 'update' })}
            />
          ) : null}
          {!p.trashedAt && (row.mine || rights.canDeploy) ? (
            <Row icon={Trash2} label="Delete preview" danger onPress={askDeletePreview} />
          ) : null}
        </>
      ) : (
        <>
          {rights.canDeploy ? (
            <Row
              icon={Sparkles}
              label={APP.updateWithAi}
              onPress={() => to('deploy', { why: 'update' })}
            />
          ) : null}
          {rights.contributor ? (
            <Row
              icon={Sparkles}
              label="Make a change"
              onPress={() => to('deploy', { why: 'change' })}
            />
          ) : null}
          <Row icon={Copy} label={APP.copyAddress} onPress={() => copy(appUrl(p.slug))} />
          {canTrash(p) && rights.canDelete ? (
            <Row icon={Trash2} label="Move to Trash…" danger onPress={() => askTrash(p)} />
          ) : null}
        </>
      )}
    </View>
  );
}

function Row({
  icon: Icon,
  label,
  danger = false,
  onPress,
}: {
  icon: ComponentType<{ size?: number; color?: string }>;
  label: string;
  danger?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[52px] flex-row items-center gap-3 px-5 active:bg-muted"
    >
      <Icon size={18} color={danger ? colors.destructive : colors.foreground} />
      <Text className={`text-base ${danger ? 'text-destructive' : 'text-foreground'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
