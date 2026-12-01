import { useMutation, useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';

import { companiesApi, filesApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { keys } from '@/core/query/keys';
import { PERSIST, STALE } from '@/core/query/queryClient';
import { useAppearance, type Appearance } from '@/core/ui/appearance';
import { Button } from '@/core/ui/Button';
import { useProjects } from '@/features/home/useProjects';
import { TRASH_DAYS } from '@/features/settings/trash';
import { formatBytes, formatDate } from '@/shared/format';

const APPEARANCES: { value: Appearance; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/**
 * Settings: this workspace, its name and files (after the web panel's
 * Settings page), then Trash and Developer, then what belongs to this phone:
 * how the app looks, and its version.
 *
 * Your own photo, name and email are on Your profile: personal and workspace
 * settings are kept apart.
 */
export default function SettingsScreen() {
  const router = useSafeRouter();
  const companyId = useSession((s) => (s.status === 'authed' ? s.activeCompanyId : null));
  const refreshSession = useSession((s) => s.refresh);
  const { can, role } = usePermissions();
  // Renaming is for Owners and Admins; everyone else reads the name.
  const canRename = can('workspace.manage');
  const projects = useProjects().data;
  const appearance = useAppearance((s) => s.appearance);
  const setAppearance = useAppearance((s) => s.setAppearance);
  const [draft, setDraft] = useState<string | null>(null);

  const company = useQuery({
    queryKey: keys.company(companyId ?? 'none'),
    queryFn: () => companiesApi.get(companyId as string),
    enabled: !!companyId,
    staleTime: STALE.slow,
    meta: PERSIST,
  });
  // Left out when the read fails: a blank fact beats a wrong one.
  const storage = useQuery({
    queryKey: keys.storage(companyId ?? 'none'),
    queryFn: () => filesApi.workspace(companyId as string),
    enabled: !!companyId,
    staleTime: STALE.slow,
    retry: false,
  });

  const name = draft ?? company.data?.name ?? '';
  const rename = useMutation({
    mutationFn: () => companiesApi.rename(companyId as string, name.trim()),
    onSuccess: async () => {
      toast.success('Workspace name updated.');
      setDraft(null);
      // The name is on Home and in the workspace menu too.
      await Promise.all([company.refetch(), refreshSession()]);
    },
  });

  const c = company.data;
  // The count is every app in the workspace; only Billing can't open them.
  const seesAllApps = role !== 'billing';
  const hasTrash = projects?.some((p) => 'trashedAt' in p) ?? false;
  const version = Constants.expoConfig?.version ?? '';

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <ScrollView
        contentContainerClassName="gap-8 px-5 pb-12 pt-6"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View className="gap-1">
          <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
            Settings
          </Text>
          <Text className="text-base text-muted-foreground">
            This workspace: its name and files.
          </Text>
        </View>

        <Section title="Workspace">
          {!c ? (
            <Text
              className={`text-base ${company.isError ? 'text-destructive' : 'text-muted-foreground'}`}
            >
              {company.isError ? errorMessage(company.error) : 'Loading workspace settings…'}
            </Text>
          ) : (
            <>
              <Text className="text-base text-muted-foreground">
                {seesAllApps ? (c.projectCount === 1 ? '1 app' : `${c.projectCount} apps`) : ''}
                {seesAllApps && c.createdAt ? ' · ' : ''}
                {c.createdAt ? `Created ${formatDate(c.createdAt)}` : ''}
              </Text>
              {canRename ? (
                <View className="gap-1.5">
                  <Text className="text-sm font-semibold text-foreground">Workspace name</Text>
                  <View className="flex-row gap-2">
                    <TextInput
                      value={name}
                      onChangeText={setDraft}
                      maxLength={60}
                      accessibilityLabel="Workspace name"
                      returnKeyType="done"
                      className="min-h-[44px] flex-1 border border-input bg-card px-3 text-base text-foreground"
                    />
                    <Button
                      busy={rename.isPending}
                      disabled={!name.trim() || name.trim() === c.name}
                      onPress={() => rename.mutate()}
                    >
                      {rename.isPending ? 'Saving…' : 'Rename'}
                    </Button>
                  </View>
                </View>
              ) : (
                <Fact k="Workspace name" v={c.name} />
              )}
              {storage.data ? (
                <Fact
                  k="File storage"
                  v={`${formatBytes(storage.data.used)} of ${formatBytes(storage.data.quota)}`}
                />
              ) : null}
              {rename.isError ? (
                <Text accessibilityRole="alert" className="text-base text-destructive">
                  {errorMessage(rename.error)}
                </Text>
              ) : null}
            </>
          )}
        </Section>

        {/* Trash: only once the API has it. */}
        {hasTrash ? (
          <Section title="Trash">
            <Text className="text-base text-muted-foreground">
              Kept for {TRASH_DAYS} days, then deleted for good. Restore one any time before that.
            </Text>
            <Button
              variant="outline"
              className="self-start"
              onPress={() => router.push('/settings/trash')}
            >
              Open Trash
            </Button>
          </Section>
        ) : null}

        {can('tokens.manage') ? (
          <Section title="Developer">
            <Text className="text-base text-muted-foreground">
              Embarko keys, for an AI that asks for one and for automated setups.
            </Text>
            <Button
              variant="outline"
              className="self-start"
              onPress={() => router.push('/settings/developer')}
            >
              Embarko keys
            </Button>
          </Section>
        ) : null}

        <Section title="Appearance">
          <View accessibilityRole="radiogroup" className="flex-row gap-2">
            {APPEARANCES.map((o) => {
              const on = appearance === o.value;
              return (
                <Pressable
                  key={o.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => setAppearance(o.value)}
                  className={`min-h-[44px] flex-1 items-center justify-center border active:opacity-70 ${
                    on ? 'border-foreground bg-foreground' : 'border-border'
                  }`}
                >
                  <Text
                    className={`text-base font-medium ${on ? 'text-background' : 'text-foreground'}`}
                  >
                    {o.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        {version ? (
          <Text className="text-sm text-muted-foreground">Embarko app version {version}</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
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

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <View>
      <Text className="text-sm text-faint">{k}</Text>
      <Text className="text-base text-foreground">{v}</Text>
    </View>
  );
}
