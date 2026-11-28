import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { deploymentsApi, envVarsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { invalidate } from '@/core/query/invalidate';
import { keys } from '@/core/query/keys';
import { queryClient } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { Eye, EyeOff, Trash2 } from '@/core/ui/icons';
import { SECRET_NAME, suggestSecretName } from '@/features/app-detail/domain';
import { useAppCan, useDeployments, useProject } from '@/features/app-detail/hooks';
import { EmptyNote, ErrorLine, PageFrame } from '@/features/app-detail/PageFrame';
import { relativeTime } from '@/shared/format';
import type { EnvVar } from '@/shared/types';

/**
 * Secrets: the keys and settings the app uses (after the web panel's
 * environment page).
 *
 * These are the most sensitive values in the app, so:
 * - a value is hidden until its eye is tapped,
 * - nothing here is kept on the phone, and it leaves memory with the screen,
 * - the screen can't be captured or recorded while it is open.
 *
 * Saving a secret does not restart the app. Apply changes does: it restarts
 * the latest version with the saved values, with no rebuild.
 */
export default function SecretsPage() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  usePreventScreenCapture();
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const { project } = useProject(projectId);
  const canEdit = useAppCan(projectId)('app.settings');
  const key = keys.envVars(companyId ?? 'none', projectId);

  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<{ key: string; value: string } | null>(null);
  // Something changed since the app last started with these values.
  const [pending, setPending] = useState(false);
  const [started, setStarted] = useState(false);

  const isStatic = project?.kind === 'static';
  const vars = useQuery({
    queryKey: key,
    queryFn: () => envVarsApi.list(companyId as string, projectId),
    enabled: !!companyId && !isStatic,
    // Never remembered: gone from memory when this screen closes.
    gcTime: 0,
    staleTime: 0,
  });
  const versions = useDeployments(projectId, canEdit && !isStatic);
  const latest = versions.data?.find((d) => d.status === 'success') ?? null;

  const changed = () => {
    setPending(true);
    setStarted(false);
    return queryClient.invalidateQueries({ queryKey: key });
  };
  const save = useMutation({
    mutationFn: (pair: { key: string; value: string }) =>
      envVarsApi.set(companyId as string, projectId, [pair]),
    onSuccess: () => {
      setName('');
      setValue('');
      setEditing(null);
      return changed();
    },
  });
  const remove = useMutation({
    mutationFn: (k: string) => envVarsApi.remove(companyId as string, projectId, k),
    onSuccess: changed,
  });
  const apply = useMutation({
    // There is no "restart" call: putting the latest working version back
    // restarts the same code with the values as they stand now.
    mutationFn: () => deploymentsApi.rollback(companyId as string, projectId, latest!.id),
    onSuccess: () => {
      setPending(false);
      setStarted(true);
      return companyId ? invalidate.project(companyId, projectId) : undefined;
    },
  });

  const trimmed = name.trim();
  const invalid = trimmed !== '' && !SECRET_NAME.test(trimmed);
  const failure = save.error ?? remove.error ?? apply.error;

  function askRemove(v: EnvVar) {
    confirm({
      title: `Remove ${v.key}?`,
      body: 'It can’t be recovered: the value isn’t stored anywhere else.',
      cta: 'Remove',
      destructive: true,
      onConfirm: () => remove.mutate(v.key),
    });
  }

  if (isStatic) {
    return (
      <PageFrame title="Secrets" appName={project?.name}>
        <EmptyNote title="Nothing to set up for a static site">
          This app is a static site, served straight from its files. Nothing runs on the server, so
          there are no environment variables to set. If the site needs configuration, put it in its
          files.
        </EmptyNote>
      </PageFrame>
    );
  }

  return (
    <PageFrame title="Secrets" appName={project?.name}>
      <ScrollView
        contentContainerClassName="gap-4 px-5 pb-10 pt-4"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Text className="text-base text-muted-foreground">
          Settings and secret keys your app uses. Your AI can add these for you.
        </Text>

        {canEdit ? (
          <View className="gap-2">
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="NAME"
              placeholderTextColor={colors.mutedForeground}
              accessibilityLabel="Name"
              autoCapitalize="characters"
              autoCorrect={false}
              className="min-h-[44px] border border-input bg-card px-3 font-mono text-base text-foreground"
            />
            {invalid ? (
              <Text accessibilityRole="alert" className="text-sm text-destructive">
                {trimmed} won’t work. Try {suggestSecretName(trimmed)}.
              </Text>
            ) : null}
            <TextInput
              value={value}
              onChangeText={setValue}
              placeholder="Value"
              placeholderTextColor={colors.mutedForeground}
              accessibilityLabel="Value"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              className="min-h-[44px] border border-input bg-card px-3 font-mono text-base text-foreground"
            />
            <Button
              className="self-start"
              busy={save.isPending && !editing}
              disabled={!trimmed || !value || invalid}
              onPress={() => save.mutate({ key: trimmed, value })}
            >
              Save
            </Button>
          </View>
        ) : null}

        {failure ? (
          <Text accessibilityRole="alert" className="text-base text-destructive">
            {errorMessage(failure)}
          </Text>
        ) : null}

        {started ? (
          <Text className="text-base text-foreground">
            <Text className="font-medium text-success-ink">Deployment started</Text> — it may take a
            little while.
          </Text>
        ) : null}
        {pending && canEdit ? (
          <View className="gap-2">
            <Button
              variant="outline"
              className="self-start"
              busy={apply.isPending}
              disabled={!latest}
              onPress={() => apply.mutate()}
            >
              {apply.isPending ? 'Applying…' : 'Apply changes'}
            </Button>
            {latest ? (
              <Text className="text-sm text-faint">
                Restarts the latest version, {latest.appVersion} ({latest.version}), with your saved
                variables. No rebuild — the running code doesn’t change.
              </Text>
            ) : null}
          </View>
        ) : null}

        {!vars.data ? (
          vars.isError ? (
            <ErrorLine>{errorMessage(vars.error)}</ErrorLine>
          ) : (
            <Text className="text-base text-muted-foreground">Loading variables…</Text>
          )
        ) : vars.data.length === 0 ? (
          <View className="-mx-5">
            <EmptyNote title="No variables">
              {canEdit ? 'Add config and secrets above.' : 'This app has none set.'}
            </EmptyNote>
          </View>
        ) : (
          <View className="border border-border bg-card">
            {vars.data.map((v, i) => {
              const open = !!shown[v.key];
              const isEditing = editing?.key === v.key;
              return (
                <View key={v.key} className={`gap-2 p-3 ${i > 0 ? 'border-t border-border' : ''}`}>
                  <View className="flex-row items-center gap-2">
                    <Text className="flex-1 font-mono text-base font-semibold text-foreground">
                      {v.key}
                    </Text>
                    <Text className="text-xs text-muted-foreground">
                      {relativeTime(v.updatedAt)}
                    </Text>
                  </View>
                  {isEditing ? (
                    <View className="gap-2">
                      <TextInput
                        value={editing.value}
                        onChangeText={(text) => setEditing({ key: v.key, value: text })}
                        accessibilityLabel={`Value for ${v.key}`}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoFocus
                        className="min-h-[44px] border border-input bg-background px-3 font-mono text-base text-foreground"
                      />
                      <View className="flex-row gap-2">
                        <Button
                          busy={save.isPending}
                          disabled={!editing.value}
                          onPress={() => save.mutate(editing)}
                        >
                          Save
                        </Button>
                        <Button variant="ghost" onPress={() => setEditing(null)}>
                          Cancel
                        </Button>
                      </View>
                    </View>
                  ) : (
                    <View className="flex-row items-center gap-1">
                      <Text
                        className="flex-1 font-mono text-sm text-muted-foreground"
                        selectable={open}
                      >
                        {v.valueHidden || v.value === null ? 'Hidden' : open ? v.value : '••••••••'}
                      </Text>
                      {!v.valueHidden && v.value !== null ? (
                        <IconButton
                          label={open ? `Hide ${v.key}` : `Show ${v.key}`}
                          onPress={() => setShown((m) => ({ ...m, [v.key]: !open }))}
                        >
                          {open ? (
                            <EyeOff size={18} color={colors.mutedForeground} />
                          ) : (
                            <Eye size={18} color={colors.mutedForeground} />
                          )}
                        </IconButton>
                      ) : null}
                      {canEdit ? (
                        <>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Change ${v.key}`}
                            hitSlop={6}
                            onPress={() => setEditing({ key: v.key, value: v.value ?? '' })}
                            className="h-10 justify-center px-2 active:opacity-70"
                          >
                            <Text className="text-sm font-medium text-foreground">Change</Text>
                          </Pressable>
                          <IconButton label={`Remove ${v.key}`} onPress={() => askRemove(v)}>
                            <Trash2 size={18} color={colors.destructive} />
                          </IconButton>
                        </>
                      ) : null}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </PageFrame>
  );
}

function IconButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      className="h-10 w-10 items-center justify-center active:opacity-70"
    >
      {children}
    </Pressable>
  );
}
