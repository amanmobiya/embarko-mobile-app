import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/core/auth/session';
import { useColors } from '@/core/ui/colors';
import { Check, LogOut } from '@/core/ui/icons';
import { HOME } from '@/features/home/strings';

/**
 * The workspace menu (hostnsoft CLAUDE.md §11), opened from the workspace's
 * name on Home. It holds what the tabs don't have.
 *
 * Built so far: Switch workspace and Log out. Invite members, Billing and
 * Your profile join it when their screens are built (Modules 6, 9 and 10), so
 * the menu never shows a row that leads nowhere.
 */
export default function WorkspaceMenuSheet() {
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.me);
  const activeCompanyId = useSession((s) => s.activeCompanyId);
  const setActiveWorkspace = useSession((s) => s.setActiveWorkspace);
  const signOut = useSession((s) => s.signOut);
  const signingOut = useSession((s) => s.signingOut);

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

      <View className="mx-5 my-3 h-px bg-border" />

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
