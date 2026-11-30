import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { toast } from 'sonner-native';

import { membersApi, projectsApi } from '@/core/api/endpoints';
import { errorMessage, HnsError } from '@/core/api/errors';
import { useActiveWorkspace, useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { invalidate } from '@/core/query/invalidate';
import { keys } from '@/core/query/keys';
import { queryClient } from '@/core/query/queryClient';
import { Avatar } from '@/core/ui/Avatar';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { Building2, Check, ChevronDown, Globe, Plus } from '@/core/ui/icons';
import { useProjects } from '@/features/home/useProjects';
import type { AccessLevel, AppAccessList, Project } from '@/shared/types';

import { grantsKeepingOthers, openModeOf, type OpenMode } from './access';
import { useAppAccessList, useAppCan } from './hooks';
import { APP } from './strings';

type Person = AppAccessList['people'][number];

/** The same words as the workspace's Members (hostnsoft app/lib/permissions.tsx). */
const LEVEL_LABELS: Record<AccessLevel, string> = {
  use: 'Can use',
  edit: 'Can contribute',
  full: 'Can edit',
};
const OFFERED_LEVELS: AccessLevel[] = ['use', 'edit', 'full'];

const ROLE_LABELS: Record<string, string> = {
  owner: 'Owner',
  admin: 'Admin',
  billing: 'Billing',
  member: 'Member',
};

// A person is a face and a first name.
const first = (p: { name: string | null; email: string | null }) =>
  p.name?.trim().split(/\s+/)[0] || p.email || 'Someone';
const nameOf = (p: { name: string | null; email: string | null }) => p.name || p.email || 'Someone';

/** Where a person's access comes from, when it is not this app alone. */
function fromWhere(p: Person): string | null {
  if (p.source === 'workspace') return 'Every app';
  if (p.source === 'role') return `${ROLE_LABELS[p.role] ?? 'Admin'} · every app`;
  if (p.source === 'creator') return 'Added this app';
  return null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The app's Members tab: who can open it (after the web panel's AppMembers and
 * AppOpenChoice). It asks one question, "Who can open it?", then lists the
 * members.
 *
 * What the list means follows the answer. Public, or everyone at the
 * workspace: everyone can already open it, so the list is who can change it
 * and adding someone gives Can edit. Only members I pick: the list is who can
 * open it and adding someone gives Can use.
 *
 * A member added to this app alone changes with one call. Someone who has
 * every app at one level is asked: this app only (their other apps keep what
 * they have), or every app. An Owner or Admin always has every app; their
 * role is changed on the workspace's Members screen.
 */
export function MembersTab({ project: p }: { project: Project }) {
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const workspace = useActiveWorkspace()?.companyName || 'your workspace';
  const { can, settled } = usePermissions();
  const canManage = settled && can('members.manage');
  const canLock = useAppCan(p.id)('app.settings');
  const access = useAppAccessList(p, true);
  const list = access.data ?? null;

  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openFor, setOpenFor] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState('');
  const projects = useProjects().data;

  const mode = openModeOf(p, list, picking);
  const forAll = mode === 'link' || mode === 'everyone';
  // Adding someone gives them what the list is a list of.
  const addLevel: AccessLevel = forAll ? 'full' : 'use';
  const listed = !list ? [] : forAll ? list.people.filter((x) => x.level !== 'use') : list.people;
  // When everyone can open it, the ones to add are those who can only use it.
  const addable = !list
    ? []
    : forAll
      ? list.people.filter((x) => x.level === 'use' && !x.isYou && x.source === 'app')
      : list.canAdd;

  const reload = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.appAccess(companyId ?? 'none', p.id) }),
      companyId ? invalidate.projects(companyId) : undefined,
    ]);

  async function lock(locked: boolean) {
    if (!companyId) return;
    await projectsApi.setLock(companyId, p.id, locked);
    // Answering here is answering the one-time "Make this app private?".
    if (!p.lockPromptSeen) await projectsApi.lockPromptSeen(companyId, p.id).catch(() => {});
  }

  /** Gives the app to every member still missing it; then, coming from Public, makes it private. */
  async function giveEveryone(userIds: string[], thenLock: boolean) {
    if (!companyId) return;
    // One call per member, five at a time: the API has no batch for one app.
    let failed = 0;
    for (let i = 0; i < userIds.length; i += 5) {
      const done = await Promise.allSettled(
        userIds.slice(i, i + 5).map((id) => membersApi.setAppAccess(companyId, p.id, id, 'use')),
      );
      failed += done.filter((r) => r.status === 'rejected').length;
    }
    if (failed) {
      const who =
        failed === userIds.length ? 'everyone' : `${failed} ${failed === 1 ? 'member' : 'members'}`;
      setError(
        thenLock
          ? `Couldn’t give this app to ${who}, so it is still public. Try again.`
          : `Couldn’t give this app to ${who}. Try again.`,
      );
    } else {
      // If any grant had failed it would stay public: locking then would shut those members out.
      if (thenLock) await lock(true);
      toast.success(`Private. Everyone at ${workspace} can open it.`);
    }
    setPicking(failed > 0 && !thenLock);
  }

  const choose = useMutation({
    mutationFn: async (next: OpenMode) => {
      setError(null);
      if (next === 'link') {
        await lock(false);
        setPicking(false);
        toast.success('Public. Anyone with the link can open it.');
        return;
      }
      if (next === 'picked') {
        if (!p.isLocked) {
          await lock(true);
          toast.success('Private. Only the members you pick can open it.');
        }
        setPicking(true);
        return;
      }
      // Everyone at the workspace. Members who reach apps one by one and
      // don't have this one must get it first, or making it private would
      // shut them out of an app they could open a moment ago.
      if (!list || !list.complete) {
        setError(
          list
            ? 'Couldn’t read every member, so this can’t be changed right now. Try again in a moment.'
            : 'Still reading who can open it. Try again in a moment.',
        );
        return;
      }
      const missing = list.canAdd;
      if (missing.length === 0) {
        if (!p.isLocked) await lock(true);
        setPicking(false);
        toast.success(`Private. Everyone at ${workspace} can open it.`);
        return;
      }
      if (!canManage) {
        setError(
          `${missing.length === 1 ? '1 member only has' : `${missing.length} members only have`} some apps. Someone who manages members can give them this one; until then, pick who can open it.`,
        );
        return;
      }
      await new Promise<void>((resolve) => {
        const wasPublic = !p.isLocked;
        confirm({
          title: p.isLocked
            ? `Let everyone at ${workspace} open it?`
            : `Make it private to everyone at ${workspace}?`,
          body: `${missing.length === 1 ? '1 member who only has some apps gets' : `${missing.length} members who only have some apps get`} this one too, as Can use, so they can still open it.`,
          cta: p.isLocked ? 'Let everyone open it' : 'Make it private',
          onConfirm: () =>
            void giveEveryone(
              missing.map((m) => m.userId),
              wasPublic,
            ).finally(resolve),
          // Backed out: nothing changes.
          onCancel: resolve,
        });
      });
    },
    onError: (e) =>
      setError(
        e instanceof HnsError && e.code === 'orphan_project'
          ? 'A temporary app can’t be made private. Keep it first.'
          : errorMessage(e),
      ),
    onSettled: reload,
  });

  const setOne = useMutation({
    mutationFn: (v: { userId: string; level: AccessLevel | null; done: string }) =>
      membersApi.setAppAccess(companyId as string, p.id, v.userId, v.level),
    onMutate: () => setError(null),
    onSuccess: (_, v) => {
      toast.success(v.done);
      setOpenFor(null);
    },
    onError: (e) => setError(errorMessage(e)),
    onSettled: reload,
  });

  /** Someone on every app, changed on this app only: they become a Member on chosen apps. */
  const onThisApp = useMutation({
    mutationFn: async (v: { person: Person; next: AccessLevel | null }) => {
      if (!companyId) return;
      // Every app has to be known, or their other apps would be lost.
      if (!projects?.some((x) => x.id === p.id)) {
        throw new Error('Couldn’t see the other apps, so nothing was changed.');
      }
      const grants = grantsKeepingOthers(projects, v.person.userId, p.id, v.person.level, v.next);
      await membersApi.update(companyId, v.person.userId, { role: 'member', access: 'chosen' });
      try {
        await membersApi.setApps(companyId, v.person.userId, grants);
      } catch (e) {
        // Put their access to every app back, as it was.
        await membersApi
          .update(companyId, v.person.userId, { role: 'member', access: v.person.level })
          .catch(() => {
            throw e;
          });
        throw new Error('Couldn’t save the other apps, so their access to every app was put back.');
      }
    },
    onMutate: () => setError(null),
    onSuccess: (_, v) => {
      toast.success(
        v.next
          ? `${nameOf(v.person)} · ${LEVEL_LABELS[v.next]} on ${p.name}`
          : `${nameOf(v.person)} can no longer open ${p.name}`,
      );
      setOpenFor(null);
    },
    onError: (e) => setError(errorMessage(e)),
    onSettled: () => {
      if (companyId) void invalidate.members(companyId);
      return reload();
    },
  });

  /** Someone on every app, changed on every app. */
  const onEveryApp = useMutation({
    mutationFn: (v: { person: Person; next: AccessLevel }) =>
      membersApi.update(companyId as string, v.person.userId, { role: 'member', access: v.next }),
    onMutate: () => setError(null),
    onSuccess: (_, v) => {
      toast.success(`${nameOf(v.person)} · ${LEVEL_LABELS[v.next]} on every app`);
      setOpenFor(null);
    },
    onError: (e) => setError(errorMessage(e)),
    onSettled: () => {
      if (companyId) void invalidate.members(companyId);
      return reload();
    },
  });

  /** A new level, or null to remove. Asks this app or every app for someone on every app. */
  function change(person: Person, next: AccessLevel | null) {
    if (next === person.level) return;
    if (person.source === 'app') {
      if (next) {
        setOne.mutate({
          userId: person.userId,
          level: next,
          done: `${nameOf(person)} · ${LEVEL_LABELS[next]} on ${p.name}`,
        });
      } else {
        askRemove(person);
      }
      return;
    }
    const name = nameOf(person);
    Alert.alert(
      next ? `${LEVEL_LABELS[next]} for ${name}?` : `Remove ${name} from ${p.name}?`,
      next
        ? `On this app only, ${name} keeps what they already have on the other apps. New apps won’t include them until you share those.`
        : `${name} keeps what they already have on the other apps.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: next ? `${LEVEL_LABELS[next]} on this app` : 'Remove from this app',
          style: next ? 'default' : 'destructive',
          onPress: () => onThisApp.mutate({ person, next }),
        },
        ...(next
          ? [
              {
                text: `${LEVEL_LABELS[next]} on every app`,
                onPress: () => onEveryApp.mutate({ person, next }),
              },
            ]
          : []),
      ],
    );
  }

  const invite = useMutation({
    mutationFn: (address: string) =>
      membersApi.invite(companyId as string, {
        email: address,
        role: 'member',
        access: 'chosen',
        grants: [{ projectId: p.id, level: addLevel }],
      }),
    onMutate: () => setError(null),
    onSuccess: (_, address) => {
      toast.success(`Invite sent to ${address}`);
      setEmail('');
      if (companyId) void invalidate.members(companyId);
      // Someone who already has an Embarko account is added at once, but the
      // first read can come back before their access to this app is saved.
      setTimeout(() => void reload(), 1500);
    },
    onError: (e) => setError(errorMessage(e)),
    onSettled: reload,
  });

  function askRemove(person: Person) {
    confirm({
      title: `Remove ${nameOf(person)} from ${p.name}?`,
      body: 'They can no longer open it. Their other apps are not touched.',
      cta: 'Remove',
      destructive: true,
      onConfirm: () =>
        setOne.mutate({
          userId: person.userId,
          level: null,
          done: `${nameOf(person)} can no longer open ${p.name}`,
        }),
    });
  }

  const busy = choose.isPending;
  const changing = setOne.isPending || onThisApp.isPending || onEveryApp.isPending;
  const typed = email.trim().toLowerCase();
  const known =
    !!list && [...list.people, ...list.canAdd].some((x) => (x.email ?? '').toLowerCase() === typed);
  const inviteable = EMAIL_RE.test(typed) && !known;
  const isPrivate = p.isLocked;

  return (
    <ScrollView contentContainerClassName="gap-3 px-5 pb-10 pt-5">
      <Text accessibilityRole="header" className="text-base font-bold text-foreground">
        {APP.whoCanOpen}
      </Text>

      <View accessibilityRole="radiogroup" className="border border-border bg-card">
        <Option
          on={!isPrivate}
          icon={<Globe size={20} color={colors.foreground} />}
          label={APP.public}
          hint={APP.publicHint}
          disabled={!canLock || busy}
          onPress={() => isPrivate && choose.mutate('link')}
        />
        <View className="h-px bg-border" />
        <Option
          on={isPrivate}
          icon={<Building2 size={20} color={colors.foreground} />}
          label={APP.privateWord}
          hint={APP.privateHint(workspace)}
          disabled={!canLock || busy}
          onPress={() => !isPrivate && choose.mutate('everyone')}
        />
        {/* The second question shows only under Private. */}
        {isPrivate ? (
          <View className="gap-1 border-t border-border py-1 pl-11 pr-3">
            <Option
              small
              on={mode === 'everyone'}
              label={APP.everyoneAt(workspace)}
              disabled={!canLock || busy || (!canManage && mode === 'picked')}
              onPress={() => mode !== 'everyone' && choose.mutate('everyone')}
            />
            <Option
              small
              on={mode === 'picked'}
              label={APP.onlyPicked}
              hint="The list below decides."
              disabled={!canLock || !canManage || busy}
              onPress={() => mode !== 'picked' && choose.mutate('picked')}
            />
          </View>
        ) : null}
      </View>

      {error ? (
        <Text accessibilityRole="alert" className="text-base text-destructive">
          {error}
        </Text>
      ) : null}

      {!list ? (
        access.isError ? (
          <Text accessibilityRole="alert" className="text-base text-destructive">
            {errorMessage(access.error)}
          </Text>
        ) : (
          <Text className="text-base text-muted-foreground">{APP.membersLoading}</Text>
        )
      ) : mode === null ? null : (
        <>
          <Text className="mt-3 text-sm font-semibold uppercase text-faint">
            {forAll ? APP.whoCanChange : APP.whoCanOpenList}
          </Text>

          <View className="border border-border bg-card">
            {listed.map((person, i) => {
              const editable =
                canManage &&
                !person.isYou &&
                (person.source === 'app' || person.source === 'workspace');
              const open = openFor === person.userId;
              const where = fromWhere(person);
              return (
                <View key={person.userId} className={i > 0 ? 'border-t border-border' : ''}>
                  <Pressable
                    accessibilityRole={editable ? 'button' : undefined}
                    accessibilityState={editable ? { expanded: open } : undefined}
                    disabled={!editable}
                    onPress={() => setOpenFor(open ? null : person.userId)}
                    className="min-h-[56px] flex-row items-center gap-3 px-3 active:bg-muted"
                  >
                    <Avatar
                      name={person.name}
                      email={person.email}
                      avatarUrl={person.avatarUrl}
                      size={28}
                    />
                    <View className="flex-1">
                      <Text className="text-base text-foreground" numberOfLines={1}>
                        {first(person)}
                        {person.isYou ? (
                          <Text className="text-muted-foreground"> (you)</Text>
                        ) : null}
                      </Text>
                      {where ? (
                        <Text className="text-xs text-muted-foreground">{where}</Text>
                      ) : null}
                    </View>
                    <Text className="text-sm text-muted-foreground">
                      {LEVEL_LABELS[person.level]}
                    </Text>
                    {editable ? <ChevronDown size={16} color={colors.mutedForeground} /> : null}
                  </Pressable>

                  {open ? (
                    <View className="border-t border-border bg-background py-1 pl-12 pr-3">
                      {OFFERED_LEVELS.map((level) => (
                        <Option
                          key={level}
                          small
                          on={person.level === level}
                          label={LEVEL_LABELS[level]}
                          disabled={changing}
                          onPress={() => change(person, level)}
                        />
                      ))}
                      <Pressable
                        accessibilityRole="button"
                        disabled={changing}
                        onPress={() => change(person, null)}
                        className="min-h-[44px] justify-center active:opacity-70"
                      >
                        <Text className="text-base text-destructive">Remove from this app</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            })}
            {listed.length === 0 ? (
              <Text className="p-3 text-base text-muted-foreground">Nobody yet.</Text>
            ) : null}
          </View>

          {canManage && addable.length > 0 ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: adding }}
                onPress={() => setAdding((on) => !on)}
                className="min-h-[44px] flex-row items-center gap-2 self-start active:opacity-70"
              >
                <Plus size={18} color={colors.foreground} />
                <Text className="text-base font-medium text-foreground">
                  {forAll ? 'Add someone who can edit it' : 'Add a member'}
                </Text>
              </Pressable>
              {adding ? (
                <View className="border border-border bg-card">
                  {addable.map((person, i) => (
                    <Pressable
                      key={person.userId}
                      accessibilityRole="button"
                      accessibilityLabel={`Add ${nameOf(person)}, ${LEVEL_LABELS[addLevel]}`}
                      disabled={changing}
                      onPress={() =>
                        setOne.mutate({
                          userId: person.userId,
                          level: addLevel,
                          done: `${nameOf(person)} · ${LEVEL_LABELS[addLevel]} on ${p.name}`,
                        })
                      }
                      className={`min-h-[52px] flex-row items-center gap-3 px-3 active:bg-muted ${
                        i > 0 ? 'border-t border-border' : ''
                      }`}
                    >
                      <Avatar
                        name={person.name}
                        email={person.email}
                        avatarUrl={person.avatarUrl}
                        size={28}
                      />
                      <Text className="flex-1 text-base text-foreground" numberOfLines={1}>
                        {nameOf(person)}
                      </Text>
                      <Text className="text-sm text-muted-foreground">
                        {LEVEL_LABELS[addLevel]}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </>
          ) : null}

          {canManage ? (
            <View className="gap-2">
              <Text className="mt-2 text-sm font-semibold uppercase text-faint">
                Invite by email
              </Text>
              <View className="flex-row gap-2">
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="name@company.com"
                  placeholderTextColor={colors.mutedForeground}
                  accessibilityLabel="Email to invite"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  returnKeyType="send"
                  onSubmitEditing={() => inviteable && invite.mutate(typed)}
                  className="min-h-[44px] flex-1 border border-input bg-card px-3 text-base text-foreground"
                />
                <Button
                  busy={invite.isPending}
                  disabled={!inviteable}
                  onPress={() => invite.mutate(typed)}
                >
                  {invite.isPending ? 'Inviting…' : 'Invite'}
                </Button>
              </View>
              <Text className="text-sm text-muted-foreground">
                {known
                  ? 'They’re already in this workspace: add them from the list above.'
                  : `They join ${workspace} as a Member and get ${LEVEL_LABELS[addLevel]} on ${p.name}.`}
              </Text>
            </View>
          ) : settled ? (
            <Text className="text-sm text-muted-foreground">An Owner or Admin adds members.</Text>
          ) : null}
          {list && !list.complete ? (
            <Text className="text-sm text-muted-foreground">
              Some members may be missing from this list.
            </Text>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

/** One choice of a question: a mark that it is chosen, its words, and one line. */
function Option({
  on,
  label,
  hint,
  icon,
  small = false,
  disabled = false,
  onPress,
}: {
  on: boolean;
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  small?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`flex-row items-center gap-3 active:opacity-70 ${
        small ? 'min-h-[44px]' : 'min-h-[60px] px-3'
      } ${disabled && !on ? 'opacity-50' : ''}`}
    >
      {icon}
      <View className="flex-1">
        <Text className={`text-base text-foreground ${on ? 'font-semibold' : ''}`}>{label}</Text>
        {hint ? <Text className="text-sm text-muted-foreground">{hint}</Text> : null}
      </View>
      {on ? <Check size={18} color={colors.foreground} /> : null}
    </Pressable>
  );
}
