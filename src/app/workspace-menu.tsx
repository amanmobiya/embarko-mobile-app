import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { inviteLinksApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { keys } from '@/core/query/keys';
import { queryClient, STALE } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { Check, CreditCard, LogOut, User, UserPlus } from '@/core/ui/icons';
import { HOME } from '@/features/home/strings';

/**
 * The workspace menu (hostnsoft CLAUDE.md §11), opened from the workspace's
 * name on Home. It holds what the tabs don't have.
 *
 * Switch workspace (with any workspace you can join by your work email),
 * Invite members, Billing, Your profile and Log out: the five the web's menu
 * has.
 */
export default function WorkspaceMenuSheet() {
  const router = useSafeRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.me);
  const activeCompanyId = useSession((s) => s.activeCompanyId);
  const setActiveWorkspace = useSession((s) => s.setActiveWorkspace);
  const signOut = useSession((s) => s.signOut);
  const signingOut = useSession((s) => s.signingOut);
  const { can, settled } = usePermissions();
  const canInvite = settled && can('members.manage');
  const canBilling = settled && can('billing.manage');

  const refreshSession = useSession((s) => s.refresh);

  // Workspaces that let in people with this person's work email, which they
  // aren't in yet. Left out when it can't be read.
  const joinable = useQuery({
    queryKey: keys.joinableWorkspaces(),
    queryFn: () => inviteLinksApi.joinable().then((r) => r.workspaces),
    staleTime: STALE.slow,
    retry: false,
  });
  const join = useMutation({
    mutationFn: (companyId: string) => inviteLinksApi.joinByDomain(companyId),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: keys.joinableWorkspaces() });
      if (result.status === 'member') {
        // In at once: open it.
        await refreshSession();
        setActiveWorkspace(result.companyId);
        router.back();
      }
    },
  });

  function choose(companyId: string) {
    setActiveWorkspace(companyId);
    router.back();
  }

  return (
    <ScrollView
      className="bg-card"
      contentContainerStyle={{ paddingTop: 28, paddingBottom: insets.bottom + 24 }}
    >
      <Text className="px-5 pb-2 text-sm font-semibold uppercase text-faint">
        {HOME.menuSwitch}
      </Text>
      {(me?.companies ?? []).map((c) => {
        const current = c.companyId === activeCompanyId;
        return (
          <Pressable
            key={c.companyId}
            accessibilityRole="button"
            accessibilityState={{ selected: current }}
            onPress={() => choose(c.companyId)}
            className="min-h-[52px] flex-row items-center gap-3 px-5 active:bg-muted"
          >
            <Text
              className={`flex-1 text-base text-foreground ${current ? 'font-semibold' : ''}`}
              numberOfLines={1}
            >
              {c.companyName}
            </Text>
            {current ? <Check size={18} color={colors.foreground} /> : null}
          </Pressable>
        );
      })}

      {(joinable.data?.length ?? 0) > 0 ? (
        <>
          <Text className="px-5 pb-1 pt-4 text-sm font-semibold uppercase text-faint">
            Your team is on Embarko
          </Text>
          {join.isError ? (
            <Text accessibilityRole="alert" className="px-5 pb-1 text-sm text-destructive">
              {errorMessage(join.error)}
            </Text>
          ) : null}
          {joinable.data!.map((w) => (
            <View key={w.companyId} className="min-h-[60px] flex-row items-center gap-3 px-5 py-2">
              <View className="flex-1">
                <Text className="text-base text-foreground" numberOfLines={1}>
                  {w.name}
                </Text>
                <Text className="text-sm text-muted-foreground">
                  {w.requested
                    ? 'You’ve joined. It shows up here once one of its admins opens Embarko.'
                    : 'Open to people with your work email.'}
                </Text>
              </View>
              {w.requested ? null : (
                <Button
                  variant="outline"
                  busy={join.isPending && join.variables === w.companyId}
                  disabled={join.isPending}
                  onPress={() => join.mutate(w.companyId)}
                >
                  {join.isPending && join.variables === w.companyId ? 'Joining…' : 'Join'}
                </Button>
              )}
            </View>
          ))}
        </>
      ) : null}

      <View className="mx-5 my-3 h-px bg-border" />

      {canInvite ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            router.back();
            router.push('/members/invite');
          }}
          className="min-h-[52px] flex-row items-center gap-3 px-5 active:bg-muted"
        >
          <UserPlus size={18} color={colors.foreground} />
          <Text className="text-base text-foreground">{HOME.menuInvite}</Text>
        </Pressable>
      ) : null}

      {canBilling ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            router.back();
            router.push('/billing');
          }}
          className="min-h-[52px] flex-row items-center gap-3 px-5 active:bg-muted"
        >
          <CreditCard size={18} color={colors.foreground} />
          <Text className="text-base text-foreground">{HOME.menuBilling}</Text>
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          router.back();
          router.push('/profile');
        }}
        className="min-h-[52px] flex-row items-center gap-3 px-5 active:bg-muted"
      >
        <User size={18} color={colors.foreground} />
        <Text className="text-base text-foreground">{HOME.menuProfile}</Text>
      </Pressable>

      {me ? (
        <Text className="px-5 pb-1 text-sm text-muted-foreground" numberOfLines={1}>
          {me.email}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: signingOut }}
        disabled={signingOut}
        onPress={() => void signOut()}
        className="min-h-[52px] flex-row items-center gap-3 px-5 active:bg-muted"
      >
        <LogOut size={18} color={colors.foreground} />
        <Text className="text-base text-foreground">{HOME.menuLogOut}</Text>
      </Pressable>
    </ScrollView>
  );
}
