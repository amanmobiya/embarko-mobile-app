import { useMutation, useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { toast } from 'sonner-native';

import { tokensApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { keys } from '@/core/query/keys';
import { queryClient } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { EmptyNote, ErrorLine, PageFrame } from '@/features/app-detail/PageFrame';
import { consoleDeployPromptWithToken } from '@/shared/deployPrompt';
import { relativeTime } from '@/shared/format';
import { randomTokenName } from '@/shared/tokenName';
import type { DeployToken, DeployTokenKind, DeployTokenSecret } from '@/shared/types';

const PERSONAL_LINE =
  'Your AI can do what you can do, in every workspace you belong to. It stops working wherever you lose access.';
const SHARED_LINE =
  'Works only in this workspace, can do everything an Admin can, and keeps working if you leave. For automated setups, not for your own AI.';

/**
 * Developer: Embarko keys, the one place keys are listed (after the web
 * panel's Settings → Developer). Copy Embarko prompt makes a key silently
 * everywhere else, so people come here only when their AI asks for a key, or
 * to replace or turn one off.
 *
 * A key's secret is shown once, when it is made or replaced. It lives only on
 * this screen while it is open: never kept on the phone, and the screen can't
 * be captured or recorded.
 */
export default function DeveloperPage() {
  usePreventScreenCapture();
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const myId = useSession((s) => s.me?.id ?? null);
  const { can, settled, role } = usePermissions();
  const allowed = !settled || can('tokens.manage');
  // A shared key outlives its maker, so only an Owner or Admin may make one.
  const canShare = role === 'owner' || role === 'admin';
  const key = keys.tokens(companyId ?? 'none');

  const [secret, setSecret] = useState<DeployTokenSecret | null>(null);
  const [naming, setNaming] = useState(false);
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<DeployTokenKind>('user');
  const [showOff, setShowOff] = useState(false);

  const list = useQuery({
    queryKey: key,
    queryFn: () => tokensApi.list(companyId as string),
    enabled: !!companyId && allowed,
    // Names and first characters only; still not kept between visits.
    gcTime: 0,
    staleTime: 0,
  });
  const reload = () => queryClient.invalidateQueries({ queryKey: key });

  const create = useMutation({
    mutationFn: (v: { label: string; kind: DeployTokenKind }) =>
      tokensApi.create(companyId as string, v.label, v.kind),
    onSuccess: (made) => {
      setSecret(made);
      setNaming(false);
      setLabel('');
      setKind('user');
      return reload();
    },
  });
  const replace = useMutation({
    mutationFn: (id: string) => tokensApi.rotate(companyId as string, id),
    onSuccess: (made) => {
      setSecret(made);
      return reload();
    },
  });
  const turnOff = useMutation({
    mutationFn: (id: string) => tokensApi.revoke(companyId as string, id),
    onSuccess: reload,
  });

  const tokens = list.data ?? [];
  const live = tokens.filter((t) => !t.revokedAt);
  const dead = tokens.filter((t) => t.revokedAt);
  const failure = create.error ?? replace.error ?? turnOff.error;

  // The one-tap path: a personal key under a suggested name. Nobody whose AI
  // just asked for a key wants to name one first.
  const quickKey = () =>
    create.mutate({ label: randomTokenName(tokens.map((t) => t.label)), kind: 'user' });

  function askTurnOff(t: DeployToken) {
    confirm({
      title: `Turn off “${t.label}”?`,
      body: `Any AI still using ${t.tokenPrefix}… stops working at once, and the key can’t be turned back on. If you only want a new one, choose Replace: the old key keeps working for an hour while you switch.`,
      cta: 'Turn off key',
      destructive: true,
      dismiss: 'Keep it',
      onConfirm: () => turnOff.mutate(t.id),
    });
  }

  const copy = (text: string, done: string) =>
    Clipboard.setStringAsync(text).then(
      () => toast.success(done),
      () => toast.error('Couldn’t copy'),
    );

  if (!allowed) {
    return (
      <PageFrame title="Developer">
        <EmptyNote title="You don’t have permission to do that.">
          An Owner or Admin can make Embarko keys.
        </EmptyNote>
      </PageFrame>
    );
  }

  return (
    <PageFrame title="Developer">
      <ScrollView
        contentContainerClassName="gap-6 px-5 pb-12 pt-4"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Text className="text-base text-muted-foreground">
          Embarko keys: for an AI that asks for one, and for automated setups.
        </Text>

        <View className="gap-3">
          <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
            Get an Embarko key
          </Text>
          <Text className="text-base text-muted-foreground">
            One tap makes a key for your own AI. Paste it when your AI asks for an Embarko key, or
            copy the prompt that already has it inside.
          </Text>
          {!naming ? (
            <>
              <Button
                className="self-start"
                busy={create.isPending}
                disabled={!companyId}
                onPress={quickKey}
              >
                {create.isPending ? 'Making your key…' : 'Get a key'}
              </Button>
              <Pressable
                accessibilityRole="button"
                onPress={() => setNaming(true)}
                className="min-h-[40px] justify-center self-start active:opacity-70"
              >
                <Text className="text-sm font-medium text-foreground underline">
                  {canShare ? 'Name it, or make a shared Embarko key' : 'Name it yourself'}
                </Text>
              </Pressable>
            </>
          ) : (
            <View className="gap-3 border border-border bg-card p-4">
              <Text className="text-base font-semibold text-foreground">Name your key</Text>
              <TextInput
                value={label}
                onChangeText={setLabel}
                placeholder="A name you’ll recognise"
                placeholderTextColor={colors.mutedForeground}
                accessibilityLabel="Key name"
                maxLength={60}
                autoFocus
                className="min-h-[44px] border border-input bg-background px-3 text-base text-foreground"
              />
              <Text className="text-sm text-muted-foreground">
                {kind === 'workspace' ? SHARED_LINE : PERSONAL_LINE}
              </Text>
              {canShare ? (
                <View className="flex-row items-center gap-3">
                  <Switch
                    accessibilityLabel="Make it a shared Embarko key for this workspace"
                    value={kind === 'workspace'}
                    onValueChange={(on) => setKind(on ? 'workspace' : 'user')}
                  />
                  <Text className="flex-1 text-base text-foreground">
                    Make it a shared Embarko key for this workspace
                  </Text>
                </View>
              ) : null}
              <View className="flex-row gap-2">
                <Button
                  busy={create.isPending}
                  disabled={!label.trim()}
                  onPress={() => create.mutate({ label: label.trim(), kind })}
                >
                  {create.isPending ? 'Creating…' : 'Create key'}
                </Button>
                <Button
                  variant="ghost"
                  disabled={create.isPending}
                  onPress={() => setNaming(false)}
                >
                  Cancel
                </Button>
              </View>
            </View>
          )}
          <Text className="text-sm text-muted-foreground">
            Deploying? <Text className="font-semibold text-foreground">Copy Embarko prompt</Text>{' '}
            already puts a key inside the prompt for you.
          </Text>
        </View>

        {failure ? (
          <Text accessibilityRole="alert" className="text-base text-destructive">
            {errorMessage(failure)}
          </Text>
        ) : null}

        {secret ? (
          <View className="gap-3 border border-foreground bg-card p-4">
            <Text className="text-base font-bold text-foreground">
              Your key is ready. It won’t be shown again.
            </Text>
            <Text className="text-sm text-muted-foreground">
              If your AI asked for a key, copy the key and paste it into the chat. Starting a new
              chat? Copy the prompt: the key is already inside it.
            </Text>
            <Text className="border border-border bg-background p-3 font-mono text-sm text-foreground">
              {secret.token}
            </Text>
            {secret.oldTokenValidUntil ? (
              <Text className="text-sm text-muted-foreground">
                The old key keeps working for an hour while you switch.
              </Text>
            ) : null}
            <Button onPress={() => void copy(secret.token, 'Key copied')}>Copy key</Button>
            <Button
              variant="outline"
              onPress={() => void copy(consoleDeployPromptWithToken(secret.token), 'Prompt copied')}
            >
              Copy Embarko prompt
            </Button>
            <Button variant="ghost" onPress={() => setSecret(null)}>
              Done
            </Button>
          </View>
        ) : null}

        {!list.data ? (
          list.isError ? (
            <ErrorLine>{errorMessage(list.error)}</ErrorLine>
          ) : (
            <Text className="text-base text-muted-foreground">Loading your keys…</Text>
          )
        ) : live.length === 0 ? (
          <View className="-mx-5">
            <EmptyNote title="No Embarko keys yet">
              Keys you make show here, so you can replace one or turn it off.
            </EmptyNote>
          </View>
        ) : (
          <View className="gap-3">
            <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
              Keys in use
            </Text>
            <View className="border border-border bg-card">
              {live.map((t, i) => (
                <View key={t.id} className={`gap-1 p-3 ${i > 0 ? 'border-t border-border' : ''}`}>
                  <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
                    {t.label}
                  </Text>
                  <Text className="text-sm text-muted-foreground">
                    Acts as {actsAs(t, myId)} · starts with{' '}
                    <Text className="font-mono">{t.tokenPrefix}</Text>
                  </Text>
                  <Text className="text-sm text-muted-foreground">
                    {t.lastUsedAt ? `Last used ${relativeTime(t.lastUsedAt)}` : 'Not used yet'} ·
                    created {relativeTime(t.createdAt)}
                  </Text>
                  <View className="flex-row gap-5">
                    <Quiet
                      label={
                        replace.isPending && replace.variables === t.id ? 'Replacing…' : 'Replace'
                      }
                      disabled={replace.isPending}
                      onPress={() => replace.mutate(t.id)}
                    />
                    <Quiet label="Turn off" danger onPress={() => askTurnOff(t)} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {dead.length > 0 ? (
          <View className="gap-2">
            <Quiet
              label={
                showOff
                  ? 'Hide keys that were turned off'
                  : `Keys that were turned off (${dead.length})`
              }
              onPress={() => setShowOff((on) => !on)}
            />
            {showOff ? (
              <View className="border border-border">
                {dead.map((t, i) => (
                  <View key={t.id} className={`gap-1 p-3 ${i > 0 ? 'border-t border-border' : ''}`}>
                    <Text className="text-base text-muted-foreground" numberOfLines={1}>
                      {t.label}
                    </Text>
                    <Text className="text-sm text-muted-foreground">
                      Starts with <Text className="font-mono">{t.tokenPrefix}</Text> · turned off{' '}
                      {relativeTime(t.revokedAt)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </PageFrame>
  );
}

/** Whose access a key carries. */
function actsAs(t: DeployToken, myId: string | null): string {
  if (t.kind === 'workspace') return 'this workspace';
  return t.createdBy === myId ? 'you' : 'a teammate';
}

function Quiet({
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
      className="min-h-[40px] justify-center self-start active:opacity-70"
    >
      <Text className={`text-sm font-medium ${danger ? 'text-destructive' : 'text-foreground'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
