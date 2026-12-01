import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { toast } from 'sonner-native';

import { projectsApi } from '@/core/api/endpoints';
import { errorMessage, HnsError } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { invalidate } from '@/core/query/invalidate';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { Check } from '@/core/ui/icons';
import { AlertsSection } from '@/features/app-detail/AlertsSection';
import { useAppCan, useProject } from '@/features/app-detail/hooks';
import { WorkingTogether } from '@/features/app-detail/WorkingTogether';
import { PageFrame } from '@/features/app-detail/PageFrame';
import { APP_DOMAIN, appHost } from '@/shared/site';
import type { Project } from '@/shared/types';

/** How long an app stays in the Trash before it is deleted for good (the API's number). */
const TRASH_DAYS = 30;

/**
 * A live app's address change takes minutes, far longer than one request, so
 * the API accepts it and the outcome is asked for every 3 seconds, for up to
 * 6 minutes (the web's numbers). Returns null when it worked, or the reason
 * in words. A 404 means the server has forgotten the move, which only happens
 * to finished ones, so it counts as done.
 */
async function awaitSlugChange(companyId: string, projectId: string): Promise<string | null> {
  const deadline = Date.now() + 6 * 60 * 1000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 3000));
    try {
      const status = await projectsApi.slugChangeStatus(companyId, projectId);
      if (status.state === 'succeeded') return null;
      if (status.state === 'failed') return status.reason ?? 'Couldn’t move your app.';
    } catch (e) {
      if (e instanceof HnsError && e.status === 404) return null;
      // A blip while asking says nothing about the move itself. Keep waiting.
    }
  }
  return 'Your app is taking longer than usual to move. Check again in a minute to see where it got to.';
}

/** Whether the API has the Trash for this app (an older API has no such field). */
const canTrash = (p: Project) => 'trashedAt' in p && !p.trashedAt && !p.isOrphan;

/**
 * Name, alerts and removal: rename the app, change its web address, choose
 * who hears when it breaks, hand it to another workspace, move it to the
 * Trash, or delete it for good (after the web panel's app Settings page).
 */
export default function AppSettingsPage() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const { project } = useProject(projectId);

  return (
    <PageFrame title="Name, alerts and removal" appName={project?.name}>
      {project ? <Body project={project} /> : null}
    </PageFrame>
  );
}

function Body({ project: p }: { project: Project }) {
  const router = useSafeRouter();
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const me = useSession((s) => s.me);
  const can = useAppCan(p.id);
  const canChange = can('app.settings');
  const canDelete = can('app.delete');
  const canMove = can('app.move');
  const workspace =
    me?.companies.find((c) => c.companyId === companyId)?.companyName ?? 'this workspace';
  const others = (me?.companies ?? []).filter((c) => c.companyId !== companyId);

  const [name, setName] = useState(p.name);
  const [slug, setSlug] = useState(p.slug);
  const [editingSlug, setEditingSlug] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [typed, setTyped] = useState('');

  const leave = () => router.dismissTo('/');
  const refresh = () => (companyId ? invalidate.projects(companyId) : undefined);

  const rename = useMutation({
    mutationFn: () => projectsApi.rename(companyId as string, p.id, name.trim()),
    onSuccess: () => {
      toast.success('Name updated', { description: 'Your app’s web address is unchanged.' });
      return refresh();
    },
  });

  // A live app is offline for a few minutes while it moves; one that never
  // deployed changes at once.
  const hasDeployed = Boolean(p.currentDeploymentId);
  const changeAddress = useMutation({
    mutationFn: async (next: string) => {
      const result = await projectsApi.changeSlug(companyId as string, p.id, next);
      // A live app has only been accepted: the outcome is collected separately.
      if (result && 'moving' in result) {
        const problem = await awaitSlugChange(companyId as string, p.id);
        if (problem) throw new Error(problem);
      }
      return next;
    },
    onSuccess: (next) => {
      toast.success('Web address updated', { description: `Your app is now at ${appHost(next)}` });
      setEditingSlug(false);
      return refresh();
    },
  });

  function askChangeAddress() {
    const next = slug.trim().toLowerCase();
    if (!next || next === p.slug) return;
    confirm({
      title: `Move this app to ${appHost(next)}?`,
      body:
        `${appHost(p.slug)} stops working straight away — there is no redirect, and the old address becomes available for someone else to take. Anything pointing at it needs updating: links you have shared, and the app name in any CI job or saved agent prompt that deploys this app.` +
        (hasDeployed
          ? '\n\nYour app will be offline for a few minutes while it moves, and it keeps everything it has stored. Keep this screen open. If anything goes wrong it is put back exactly as it was.'
          : ''),
      cta: hasDeployed ? 'Move the app' : 'Change address',
      destructive: true,
      onConfirm: () => changeAddress.mutate(next),
    });
  }

  const move = useMutation({
    mutationFn: (to: string) => projectsApi.move(companyId as string, p.id, to),
    onSuccess: (_, to) => {
      const targetName = others.find((c) => c.companyId === to)?.companyName ?? 'the workspace';
      toast.success(`Moved to ${targetName}`, {
        description: 'Your app is live at the same address.',
      });
      void invalidate.projects(to);
      void refresh();
      leave();
    },
  });

  const restore = (app: Project) =>
    projectsApi.restore(companyId as string, app.id).then(
      () => {
        toast.success(`${app.name} is back on your list`);
        return refresh();
      },
      (e) => toast.error(errorMessage(e)),
    );

  const trash = useMutation({
    mutationFn: () => projectsApi.trash(companyId as string, p.id),
    onSuccess: () => {
      toast.success(`${p.name} moved to Trash`, {
        action: { label: 'Undo', onClick: () => void restore(p) },
      });
      void refresh();
      leave();
    },
  });

  const remove = useMutation({
    mutationFn: () => projectsApi.remove(companyId as string, p.id),
    onSuccess: () => {
      toast.success(`${p.name} removed`);
      void refresh();
      leave();
    },
  });

  function askMove(to: string) {
    const targetName = others.find((c) => c.companyId === to)?.companyName ?? 'the workspace';
    confirm({
      title: `Move ${p.name} to ${targetName}?`,
      body: `It keeps running at ${appHost(p.slug)} with everything it has — nothing is redeployed and nobody visiting it will notice. From now on it is managed in ${targetName}, and people who are only in ${workspace} can no longer see it.\n\nAn AI using a shared key from ${workspace} will stop reaching it. A personal key keeps working for anyone who is in ${targetName}.`,
      cta: 'Move app',
      onConfirm: () => move.mutate(to),
    });
  }

  function askTrash() {
    confirm({
      title: `Move ${p.name} to Trash?`,
      body: `It leaves the list and visitors see that it’s in the Trash. Everything is kept, and anyone who can change it can restore it for ${TRASH_DAYS} days. Then it’s deleted for good.`,
      cta: 'Move to Trash',
      destructive: true,
      onConfirm: () => trash.mutate(),
    });
  }

  const trashable = canTrash(p);
  const failure = rename.error ?? changeAddress.error ?? move.error ?? trash.error ?? remove.error;

  return (
    <ScrollView
      contentContainerClassName="gap-8 px-5 pb-12 pt-4"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {failure ? (
        <Text accessibilityRole="alert" className="text-base text-destructive">
          {errorMessage(failure)}
        </Text>
      ) : null}

      <Section title="Name">
        <Text className="text-base text-muted-foreground">
          This is the name you see here. Changing it leaves your app at {appHost(p.slug)}, so links
          you have already shared keep working.
        </Text>
        {canChange ? (
          <View className="flex-row gap-2">
            <TextInput
              value={name}
              onChangeText={setName}
              maxLength={60}
              accessibilityLabel="App name"
              returnKeyType="done"
              className="min-h-[44px] flex-1 border border-input bg-card px-3 text-base text-foreground"
            />
            <Button
              busy={rename.isPending}
              disabled={!name.trim() || name.trim() === p.name}
              onPress={() => rename.mutate()}
            >
              {rename.isPending ? 'Saving…' : 'Save'}
            </Button>
          </View>
        ) : (
          <Text className="text-base font-semibold text-foreground">{p.name}</Text>
        )}
      </Section>

      <Section title="Web address">
        {!editingSlug ? (
          <View className="flex-row items-center gap-3">
            <Text className="flex-1 font-mono text-base text-foreground">{appHost(p.slug)}</Text>
            {canChange ? (
              <Button
                variant="outline"
                onPress={() => {
                  setSlug(p.slug);
                  changeAddress.reset();
                  setEditingSlug(true);
                }}
              >
                Change
              </Button>
            ) : null}
          </View>
        ) : (
          <>
            <Text className="text-base text-muted-foreground">
              The first part of your app’s web address, and the name your AI uses for it. Small
              letters, numbers and dashes only.{' '}
              {hasDeployed
                ? 'Moving a live app takes it offline for a few minutes, so it’s limited to one change a week.'
                : 'Changing it now is instant, because this app hasn’t deployed yet.'}
            </Text>
            <View className="flex-row items-center gap-2">
              <TextInput
                value={slug}
                // Lowercased as you type, because the address really is lowercase.
                onChangeText={(text) => setSlug(text.toLowerCase())}
                maxLength={63}
                accessibilityLabel="App web address"
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                autoFocus
                editable={!changeAddress.isPending}
                className="min-h-[44px] flex-1 border border-input bg-card px-3 font-mono text-base text-foreground"
              />
              <Text className="font-mono text-sm text-muted-foreground">.{APP_DOMAIN}</Text>
            </View>
            {changeAddress.isPending && hasDeployed ? (
              <Text className="text-sm text-muted-foreground">
                Moving your app. This takes a few minutes; keep this screen open.
              </Text>
            ) : null}
            <View className="flex-row gap-2">
              <Button
                busy={changeAddress.isPending}
                disabled={!slug.trim() || slug.trim() === p.slug}
                onPress={askChangeAddress}
              >
                {changeAddress.isPending ? (hasDeployed ? 'Moving…' : 'Saving…') : 'Save'}
              </Button>
              <Button
                variant="ghost"
                disabled={changeAddress.isPending}
                onPress={() => setEditingSlug(false)}
              >
                Cancel
              </Button>
            </View>
          </>
        )}
      </Section>

      {canChange && !p.isOrphan ? <WorkingTogether project={p} /> : null}

      {!p.isOrphan ? <AlertsSection projectId={p.id} /> : null}

      {others.length > 0 && canMove ? (
        <Section title="Move to another workspace">
          <Text className="text-base text-muted-foreground">
            Hand this app to another workspace you’re in. It stays live at the same address, with
            its settings, domains and history.
          </Text>
          <View accessibilityRole="radiogroup" className="border border-border bg-card">
            {others.map((c, i) => {
              const on = target === c.companyId;
              return (
                <Pressable
                  key={c.companyId}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => setTarget(c.companyId)}
                  className={`min-h-[48px] flex-row items-center gap-3 px-3 active:bg-muted ${
                    i > 0 ? 'border-t border-border' : ''
                  }`}
                >
                  <Text className="flex-1 text-base text-foreground" numberOfLines={1}>
                    {c.companyName}
                  </Text>
                  {on ? <Check size={18} color={colors.foreground} /> : null}
                </Pressable>
              );
            })}
          </View>
          <Button
            variant="outline"
            className="self-start"
            busy={move.isPending}
            disabled={!target}
            onPress={() => target && askMove(target)}
          >
            {move.isPending ? 'Moving…' : 'Move app'}
          </Button>
        </Section>
      ) : null}

      {/* Trash first: it can be undone for 30 days. Deleting for good stays
          one step further, with the name typed. */}
      {canDelete && trashable ? (
        <Section title="Move this app to Trash">
          <Text className="text-base text-muted-foreground">
            It leaves the list and visitors see that it’s in the Trash. Everything is kept, and it
            can be restored for {TRASH_DAYS} days.
          </Text>
          <Button
            variant="outline"
            className="self-start"
            busy={trash.isPending}
            onPress={askTrash}
          >
            Move to Trash…
          </Button>
          {!deleteOpen ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setDeleteOpen(true)}
              className="min-h-[44px] justify-center self-start active:opacity-70"
            >
              <Text className="text-sm text-muted-foreground underline">
                Delete for good instead
              </Text>
            </Pressable>
          ) : null}
        </Section>
      ) : null}

      {canDelete && (!trashable || deleteOpen) ? (
        <View className="gap-3 border border-destructive p-4">
          <Text accessibilityRole="header" className="text-lg font-bold text-destructive">
            {trashable ? 'Delete for good' : 'Remove this app'}
          </Text>
          <Text className="text-base text-muted-foreground">
            This can’t be undone, and it isn’t instant —{' '}
            <Text className="font-semibold text-foreground">
              your app keeps running for a while
            </Text>{' '}
            before it is permanently removed.
          </Text>
          <TextInput
            value={typed}
            onChangeText={setTyped}
            placeholder={`Type “${p.name}” to confirm`}
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel={`Type the app name, ${p.name}, to confirm removal`}
            autoCapitalize="none"
            autoCorrect={false}
            className="min-h-[44px] border border-input bg-card px-3 text-base text-foreground"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: typed !== p.name || remove.isPending }}
            disabled={typed !== p.name || remove.isPending}
            onPress={() => remove.mutate()}
            className={`min-h-[44px] items-center justify-center self-start bg-destructive px-5 active:opacity-80 ${
              typed !== p.name ? 'opacity-50' : ''
            }`}
          >
            <Text className="text-base font-semibold text-destructive-foreground">
              {remove.isPending ? 'Removing…' : trashable ? 'Delete for good' : 'Remove app'}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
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
