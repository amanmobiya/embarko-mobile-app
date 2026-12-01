import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { membersApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { Check } from '@/core/ui/icons';
import { useProjects } from '@/features/home/useProjects';
import { refreshMembers, useMembers } from '@/features/members/hooks';
import { firstName, LEVEL_LABELS, LEVELS } from '@/features/members/labels';
import type { AccessLevel } from '@/shared/types';

/**
 * Only some apps: tick the apps this member gets, and how far on each (after
 * the web panel's AccessDialog). An app they added is theirs in full, so it
 * is shown ticked and can't be changed.
 */
export default function MemberAppsSheet() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const router = useSafeRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const companyId = useSession((s) => s.activeCompanyId);
  const m = useMembers().data?.members.find((x) => x.userId === userId) ?? null;
  const apps = useProjects().data ?? [];
  // projectId → level, for the ticked apps. Starts from what they have today.
  const [wanted, setWanted] = useState<Record<string, AccessLevel>>(() =>
    Object.fromEntries((m?.access === 'chosen' ? m.apps : []).map((g) => [g.projectId, g.level])),
  );

  const save = useMutation({
    mutationFn: async () => {
      if (!companyId || !m) return;
      if (m.role !== 'member' || m.access !== 'chosen') {
        await membersApi.update(companyId, m.userId, { role: 'member', access: 'chosen' });
      }
      await membersApi.setApps(
        companyId,
        m.userId,
        Object.entries(wanted).map(([projectId, level]) => ({ projectId, level })),
      );
    },
    onSuccess: () => router.back(),
    onSettled: () => refreshMembers(companyId),
  });

  if (!m) return <View className="h-24 bg-card" />;

  function toggle(projectId: string) {
    setWanted((w) => {
      const next = { ...w };
      if (next[projectId]) delete next[projectId];
      else next[projectId] = 'use';
      return next;
    });
  }

  return (
    <ScrollView
      className="bg-card"
      contentContainerClassName="gap-3 px-5 pt-8"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
        {firstName(m)}’s access
      </Text>
      <Text className="text-base text-muted-foreground">They only see the apps you tick.</Text>

      <View className="border border-border">
        {apps.length === 0 ? (
          <Text className="p-3 text-base text-muted-foreground">No apps yet.</Text>
        ) : null}
        {apps.map((a, i) => {
          const theirs = a.createdBy === m.userId;
          const level = theirs ? 'full' : wanted[a.id];
          const on = !!level;
          return (
            <View key={a.id} className={i > 0 ? 'border-t border-border' : ''}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled: theirs }}
                disabled={theirs}
                onPress={() => toggle(a.id)}
                className="min-h-[52px] flex-row items-center gap-3 px-3 active:bg-muted"
              >
                <View
                  className={`h-5 w-5 items-center justify-center border ${
                    on ? 'border-foreground bg-foreground' : 'border-control'
                  }`}
                >
                  {on ? <Check size={14} color={colors.background} /> : null}
                </View>
                <Text className="flex-1 text-base text-foreground" numberOfLines={1}>
                  {a.name || a.slug}
                </Text>
                {theirs ? (
                  <Text className="text-sm text-muted-foreground">They added it</Text>
                ) : null}
              </Pressable>
              {on && !theirs ? (
                <View accessibilityRole="radiogroup" className="flex-row gap-2 pb-3 pl-11 pr-3">
                  {LEVELS.map((l) => {
                    const picked = level === l;
                    return (
                      <Pressable
                        key={l}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: picked }}
                        accessibilityLabel={`${LEVEL_LABELS[l]} on ${a.name}`}
                        onPress={() => setWanted((w) => ({ ...w, [a.id]: l }))}
                        className={`h-9 justify-center border px-3 active:opacity-70 ${
                          picked ? 'border-foreground bg-foreground' : 'border-border'
                        }`}
                      >
                        <Text
                          className={`text-sm font-medium ${
                            picked ? 'text-background' : 'text-foreground'
                          }`}
                        >
                          {LEVEL_LABELS[l]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      {save.isError ? (
        <Text accessibilityRole="alert" className="text-base text-destructive">
          {errorMessage(save.error)}
        </Text>
      ) : null}
      <Button busy={save.isPending} onPress={() => save.mutate()}>
        {save.isPending ? 'Saving…' : 'Done'}
      </Button>
    </ScrollView>
  );
}
