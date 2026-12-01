import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';

import { membersApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useActiveWorkspace, useSession } from '@/core/auth/session';
import { Avatar } from '@/core/ui/Avatar';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { Check } from '@/core/ui/icons';
import { refreshMembers, useIsOwner, useMembers } from '@/features/members/hooks';
import {
  ACCESS_LABELS,
  displayName,
  firstName,
  MENU_LABELS,
  MENU_OPTIONS,
  menuValue,
  type MenuValue,
} from '@/features/members/labels';
import type { Member } from '@/shared/types';

/**
 * One member: the one choice (Admin · an access to every app · only some apps
 * · Billing only), then what only an Owner may do, then Remove (after the web
 * panel's row menu in TeamRoles.tsx).
 */
export default function MemberSheet() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const router = useSafeRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const companyId = useSession((s) => s.activeCompanyId);
  const workspace = useActiveWorkspace()?.companyName || 'this workspace';
  const isOwner = useIsOwner();
  const m = useMembers().data?.members.find((x) => x.userId === userId) ?? null;

  const act = useMutation({
    mutationFn: (v: { run: () => Promise<unknown>; done?: string; close?: boolean }) => v.run(),
    onSuccess: (_, v) => {
      if (v.done) toast.success(v.done);
      if (v.close) router.back();
    },
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => refreshMembers(companyId),
  });

  if (!m || !companyId) return <View className="h-24 bg-card" />;
  const current = menuValue(m);

  function chooseApps(member: Member) {
    router.replace({ pathname: '/members/apps', params: { userId: member.userId } });
  }

  function pick(member: Member, v: MenuValue) {
    if (!companyId || v === current) return;
    if (v === 'admin' || v === 'billing') {
      act.mutate({ run: () => membersApi.update(companyId, member.userId, { role: v }) });
      return;
    }
    if (v === 'chosen') return chooseApps(member);
    const save = () =>
      act.mutate({
        run: () => membersApi.update(companyId, member.userId, { role: 'member', access: v }),
        done: `${firstName(member)} · ${ACCESS_LABELS[v]}`,
      });
    // Someone on chosen apps going to every app: their picked apps are replaced.
    if (member.role === 'member' && member.access === 'chosen') {
      confirm({
        title: `${ACCESS_LABELS[v]}?`,
        body: `This replaces the apps you picked for ${firstName(member)}. It includes apps added later.`,
        cta: ACCESS_LABELS[v],
        dismiss: 'Keep as is',
        onConfirm: save,
      });
      return;
    }
    save();
  }

  return (
    <ScrollView
      className="bg-card"
      contentContainerStyle={{ paddingTop: 28, paddingBottom: insets.bottom + 24 }}
    >
      <View className="flex-row items-center gap-3 px-5 pb-4">
        <Avatar name={m.name} email={m.email} avatarUrl={m.avatarUrl} size={44} />
        <View className="flex-1">
          <Text className="text-xl font-bold text-foreground" numberOfLines={1}>
            {displayName(m)}
          </Text>
          {m.name && m.email ? (
            <Text className="text-sm text-muted-foreground" numberOfLines={1}>
              {m.email}
            </Text>
          ) : null}
        </View>
      </View>

      <View accessibilityRole="radiogroup">
        {MENU_OPTIONS.filter((v) => m.role !== 'owner' || v !== 'chosen').map((v) => {
          const on = v === current && m.role !== 'owner';
          return (
            <Pressable
              key={v}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              disabled={act.isPending}
              onPress={() => pick(m, v)}
              className="min-h-[52px] flex-row items-center gap-3 px-5 active:bg-muted"
            >
              <Text className={`flex-1 text-base text-foreground ${on ? 'font-semibold' : ''}`}>
                {MENU_LABELS[v]}
              </Text>
              {on ? <Check size={18} color={colors.foreground} /> : null}
            </Pressable>
          );
        })}
        {m.role === 'member' && m.access === 'chosen' ? (
          <Action label="Change which apps…" onPress={() => chooseApps(m)} />
        ) : null}
      </View>

      <View className="mx-5 my-2 h-px bg-border" />

      {isOwner && m.role !== 'owner' ? (
        <Action
          label="Make Owner"
          onPress={() =>
            confirm({
              title: `Make ${firstName(m)} an Owner?`,
              body: 'Owners can do everything here, including changing other Owners and the plan. You stay an Owner.',
              cta: 'Make Owner',
              onConfirm: () =>
                act.mutate({
                  run: () => membersApi.update(companyId, m.userId, { role: 'owner' }),
                  done: `${firstName(m)} is now an Owner`,
                }),
            })
          }
        />
      ) : null}
      {isOwner && m.role === 'owner' ? (
        <Action
          label="Make Admin"
          onPress={() =>
            act.mutate({ run: () => membersApi.update(companyId, m.userId, { role: 'admin' }) })
          }
        />
      ) : null}
      {isOwner ? (
        <Action
          label="Hand over ownership"
          onPress={() =>
            confirm({
              title: `Make ${displayName(m)} the Owner of ${workspace}?`,
              body: 'They get full control, including billing. You become an Admin.',
              cta: 'Hand over',
              dismiss: 'Keep as is',
              destructive: true,
              onConfirm: () =>
                act.mutate({
                  run: () => membersApi.transferOwnership(companyId, m.userId),
                  done: `${displayName(m)} is now the Owner`,
                  close: true,
                }),
            })
          }
        />
      ) : null}
      <Action
        label="Remove"
        danger
        onPress={() =>
          confirm({
            title: `Remove ${displayName(m)} from ${workspace}?`,
            body: 'They lose access to every app.',
            cta: 'Remove',
            dismiss: 'Keep as is',
            destructive: true,
            onConfirm: () =>
              act.mutate({ run: () => membersApi.remove(companyId, m.userId), close: true }),
          })
        }
      />
    </ScrollView>
  );
}

function Action({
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
      onPress={onPress}
      className="min-h-[52px] justify-center px-5 active:bg-muted"
    >
      <Text className={`text-base ${danger ? 'text-destructive' : 'text-foreground'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
