import { FlashList } from '@shopify/flash-list';
import { useMutation } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { memo, useMemo, useState } from 'react';
import { Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';

import { membersApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useActiveWorkspace, useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { Avatar } from '@/core/ui/Avatar';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { ChevronRight, Search } from '@/core/ui/icons';
import { useProjects } from '@/features/home/useProjects';
import { refreshMembers, useIsOwner, useJoinRequests, useMembers } from '@/features/members/hooks';
import {
  displayName,
  firstName,
  inviteMessage,
  isOwnerish,
  joinNames,
  LEVEL_LABELS,
  lockReason,
  ROLE_HINTS,
  ROLE_LABELS,
  rowLabel,
} from '@/features/members/labels';
import { relativeTime } from '@/shared/format';
import type { JoinRequest, Member, PendingInvite, Project } from '@/shared/types';

/** The Find field appears once the list is longer than a screen. */
const FIND_FROM = 8;

/**
 * Members: who is in the workspace, who is invited or asking to join (after
 * the web panel's Members, TeamRoles.tsx). Everyone may look; only Owners and
 * Admins get the controls.
 *
 * Words first: the title is on screen at once and the list opens on last
 * visit's copy.
 */
export default function MembersScreen() {
  const router = useSafeRouter();
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const workspace = useActiveWorkspace()?.companyName || 'your workspace';
  const { can, settled, role } = usePermissions();
  const canManage = settled && can('members.manage');
  const isOwner = useIsOwner();
  const { data: list, isError, error, refetch, isRefetching } = useMembers();
  const requests = useJoinRequests();
  const apps = useProjects().data;
  const [find, setFind] = useState('');
  const [rowError, setRowError] = useState<string | null>(null);

  const act = useMutation({
    mutationFn: (v: { run: () => Promise<unknown>; done?: string }) => v.run(),
    onMutate: () => setRowError(null),
    onSuccess: (_, v) => {
      if (v.done) toast.success(v.done);
    },
    onError: (e) => setRowError(errorMessage(e)),
    onSettled: () => refreshMembers(companyId),
  });

  const q = find.trim().toLowerCase();
  const members = useMemo(() => {
    const all = list?.members ?? [];
    if (!q) return all;
    return all.filter(
      (m) => (m.name ?? '').toLowerCase().includes(q) || (m.email ?? '').toLowerCase().includes(q),
    );
  }, [list, q]);
  const invites = (list?.invites ?? []).filter((i) => !q || i.email.toLowerCase().includes(q));
  // Apps someone added are theirs in full, so they aren't counted as "given".
  const createdBy = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const a of apps ?? []) {
      if (!a.createdBy) continue;
      const set = map.get(a.createdBy) ?? new Set<string>();
      set.add(a.id);
      map.set(a.createdBy, set);
    }
    return map;
  }, [apps]);
  const count = list?.members.length ?? 0;

  function openMember(m: Member) {
    router.push({ pathname: '/members/[userId]', params: { userId: m.userId } });
  }

  function requestMenu(r: JoinRequest) {
    if (!companyId) return;
    const who = r.name || r.email;
    confirm({
      title: `Decline ${who}?`,
      body: 'They are not added to this workspace.',
      cta: 'Decline',
      destructive: true,
      onConfirm: () => act.mutate({ run: () => membersApi.rejectRequest(companyId, r.id) }),
    });
  }

  const header = (
    <View className="gap-4 pb-2 pt-6">
      <View className="gap-1 px-5">
        <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
          Members
        </Text>
        {list ? (
          <Text className="text-base text-muted-foreground">
            {count} {count === 1 ? 'member' : 'members'} in {workspace}
          </Text>
        ) : null}
      </View>

      {canManage ? (
        <Button className="mx-5" onPress={() => router.push('/members/invite')}>
          Invite members
        </Button>
      ) : null}

      <YourAccess role={role} members={list?.members ?? []} apps={apps ?? []} />

      {rowError ? (
        <Text accessibilityRole="alert" className="px-5 text-base text-destructive">
          {rowError}
        </Text>
      ) : null}
      {isError && list ? (
        <Text className="px-5 text-sm text-muted-foreground">{errorMessage(error)}</Text>
      ) : null}

      {canManage && (requests.data?.length ?? 0) > 0 ? (
        <View className="gap-2">
          <SectionTitle>Join requests</SectionTitle>
          <View className="mx-5 border border-border bg-card">
            {requests.data!.map((r, i) => (
              <View key={r.id} className={`gap-2 p-3 ${i > 0 ? 'border-t border-border' : ''}`}>
                <Text className="text-base font-medium text-foreground" numberOfLines={1}>
                  {r.name || r.email}
                </Text>
                <Text className="text-sm text-muted-foreground">
                  {r.eligible ? 'Used the invite link' : 'Asked for access'} ·{' '}
                  {relativeTime(r.createdAt)}
                </Text>
                {r.reason ? (
                  <Text className="text-sm text-muted-foreground">“{r.reason}”</Text>
                ) : null}
                <View className="flex-row gap-2">
                  <Button
                    disabled={act.isPending}
                    onPress={() =>
                      companyId &&
                      act.mutate({
                        run: () => membersApi.approveRequest(companyId, r.id),
                        done: `${r.name || r.email} joined`,
                      })
                    }
                  >
                    Approve
                  </Button>
                  <Button variant="ghost" disabled={act.isPending} onPress={() => requestMenu(r)}>
                    Decline
                  </Button>
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {list && !list.complete ? (
        <Text className="px-5 text-sm text-muted-foreground">
          Some members may be missing from this list.
        </Text>
      ) : null}

      {count >= FIND_FROM ? (
        <View className="mx-5 h-11 flex-row items-center gap-2 border border-border px-3">
          <Search size={16} color={colors.mutedForeground} />
          <TextInput
            value={find}
            onChangeText={setFind}
            placeholder="Find a member"
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Find a member"
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            className="flex-1 text-base text-foreground"
          />
        </View>
      ) : null}
    </View>
  );

  const empty = !list ? (
    isError ? (
      <View className="gap-3 px-5">
        <Text accessibilityRole="alert" className="text-base text-destructive">
          {errorMessage(error)}
        </Text>
        <Button variant="outline" onPress={() => void refetch()}>
          Try again
        </Button>
      </View>
    ) : (
      <Text className="px-5 text-base text-muted-foreground">Loading members…</Text>
    )
  ) : (
    <Text className="px-5 py-4 text-base text-muted-foreground">No member matches that.</Text>
  );

  const footer =
    canManage && invites.length > 0 ? (
      <View className="mt-6 gap-2">
        <SectionTitle>Pending invites</SectionTitle>
        <View className="mx-5 border border-border bg-card">
          {invites.map((i, n) => (
            <InviteRow
              key={i.id}
              invite={i}
              first={n === 0}
              locked={isOwnerish(i.role) && !isOwner}
              busy={act.isPending}
              onResend={() =>
                companyId &&
                act.mutate({
                  run: () => membersApi.resendInvite(companyId, i.id),
                  done: `Invite sent again to ${i.email}`,
                })
              }
              onCopy={() =>
                Clipboard.setStringAsync(inviteMessage(workspace, i.email, i.role)).then(
                  () => toast.success('Invitation copied'),
                  () => toast.error('Couldn’t copy'),
                )
              }
              onCancel={() =>
                confirm({
                  title: `Cancel the invite to ${i.email}?`,
                  body: 'The link in their email stops working.',
                  cta: 'Cancel invite',
                  destructive: true,
                  dismiss: 'Keep it',
                  onConfirm: () =>
                    companyId &&
                    act.mutate({ run: () => membersApi.cancelInvite(companyId, i.id) }),
                })
              }
            />
          ))}
        </View>
      </View>
    ) : null;

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <FlashList<Member>
        data={members}
        keyExtractor={(m) => m.userId}
        renderItem={({ item }) => (
          <MemberRow
            member={item}
            label={rowLabel(item, createdBy.get(item.userId) ?? new Set())}
            onOpen={canManage && !lockReason(item, isOwner) ? openMember : undefined}
          />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
              void requests.refetch();
            }}
            tintColor={colors.mutedForeground}
          />
        }
      />
    </SafeAreaView>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <Text className="px-5 text-sm font-semibold uppercase text-faint">{children}</Text>;
}

/** One member, one row: face, name, and what they can do here. */
const MemberRow = memo(function MemberRow({
  member: m,
  label,
  onOpen,
}: {
  member: Member;
  label: string;
  onOpen?: (m: Member) => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={onOpen ? 'button' : undefined}
      accessibilityLabel={`${displayName(m)}, ${label}`}
      disabled={!onOpen}
      onPress={() => onOpen?.(m)}
      className="min-h-[60px] flex-row items-center gap-3 border-b border-border px-5 py-2 active:bg-muted"
    >
      <Avatar name={m.name} email={m.email} avatarUrl={m.avatarUrl} size={34} />
      <View className="flex-1">
        <Text className="text-base text-foreground" numberOfLines={1}>
          {displayName(m)}
          {m.isYou ? <Text className="text-muted-foreground"> (you)</Text> : null}
        </Text>
        <Text className="text-sm text-muted-foreground" numberOfLines={1}>
          {label}
        </Text>
      </View>
      {onOpen ? <ChevronRight size={18} color={colors.mutedForeground} /> : null}
    </Pressable>
  );
});

function InviteRow({
  invite: i,
  first,
  locked,
  busy,
  onResend,
  onCopy,
  onCancel,
}: {
  invite: PendingInvite;
  first: boolean;
  locked: boolean;
  busy: boolean;
  onResend: () => void;
  onCopy: () => void;
  onCancel: () => void;
}) {
  return (
    <View className={`gap-1 p-3 ${first ? '' : 'border-t border-border'}`}>
      <Text className="text-base text-foreground" numberOfLines={1}>
        {i.email}
      </Text>
      <Text className="text-sm text-muted-foreground">
        {ROLE_LABELS[i.role]} · invited {relativeTime(i.createdAt)}
      </Text>
      <View className="flex-row flex-wrap gap-x-5">
        <Link label="Send again" disabled={busy} onPress={onResend} />
        <Link label="Copy invitation" onPress={onCopy} />
        {locked ? null : <Link label="Cancel invite" danger disabled={busy} onPress={onCancel} />}
      </View>
      {locked ? (
        <Text className="text-xs text-muted-foreground">
          Only an Owner can cancel an Owner or Admin invite.
        </Text>
      ) : null}
    </View>
  );
}

function Link({
  label,
  danger = false,
  disabled = false,
  onPress,
}: {
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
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

/**
 * What the signed-in person can do here, in one line, and who to ask for
 * more. For someone who doesn't manage members, this is the screen's answer.
 */
function YourAccess({
  role,
  members,
  apps,
}: {
  role: string | null;
  members: Member[];
  apps: Project[];
}) {
  const me = members.find((m) => m.isYou);
  if (!me || !role) return null;
  // Owners and Admins manage this screen; they don't need telling.
  if (role === 'owner' || role === 'admin') return null;

  const managers = members.filter((m) => isOwnerish(m.role) && !m.isYou).map((m) => firstName(m));
  const ask = managers.length
    ? `Need more? Ask an Owner or Admin: ${joinNames(
        managers.length > 3 ? [...managers.slice(0, 3), 'others'] : managers,
      )}.`
    : 'Need more? Ask an Owner or Admin.';

  let line: string;
  if (me.role !== 'member') {
    line = ROLE_HINTS[me.role];
  } else if (me.access && me.access !== 'chosen') {
    line = {
      use: 'You can use all apps',
      edit: 'You can contribute to all apps',
      full: 'You can edit all apps',
    }[me.access];
  } else {
    const named = (level: 'use' | 'edit' | 'full') =>
      me.apps
        .filter((g) => g.level === level)
        .map((g) => apps.find((a) => a.id === g.projectId)?.name)
        .filter((n): n is string => !!n);
    const parts = [
      named('full').length ? `${LEVEL_LABELS.full} ${joinNames(named('full'))}` : '',
      named('edit').length ? `Can contribute to ${joinNames(named('edit'))}` : '',
      named('use').length ? `${LEVEL_LABELS.use} ${joinNames(named('use'))}` : '',
    ].filter(Boolean);
    const n = me.apps.length;
    line = n
      ? `You have ${n} ${n === 1 ? 'app' : 'apps'}: ${parts.join(', ')}.`
      : 'You don’t have any apps yet.';
  }

  return (
    <View className="mx-5 gap-1 bg-card p-4">
      <Text className="text-base font-medium text-foreground">Your access</Text>
      <Text className="text-base text-foreground">{line}</Text>
      <Text className="text-sm text-muted-foreground">{ask}</Text>
    </View>
  );
}
