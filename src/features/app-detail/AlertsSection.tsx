import { useMutation, useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import { toast } from 'sonner-native';

import { alertsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { keys } from '@/core/query/keys';
import { queryClient, STALE } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { Mail, Phone, Trash2, Webhook } from '@/core/ui/icons';
import { formatDateTime } from '@/shared/format';
import type { AlertChannel, AlertChannelType, AlertSettings } from '@/shared/types';

const M91_IOS = 'https://apps.apple.com/app/id6759090472';
const M91_ANDROID = 'https://play.google.com/store/apps/details?id=com.msg91.m91';

/**
 * Alerts: who hears when this app breaks (after the web panel's
 * ProjectAlerts). The app's creator is always emailed; more people can be
 * added by email, a Slack or Discord channel, or a phone that rings through
 * M91. What counts as broken is Embarko's to decide, not a setting.
 */
export function AlertsSection({ projectId }: { projectId: string }) {
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const key = keys.alerts(companyId ?? 'none', projectId);
  const [adding, setAdding] = useState<AlertChannelType | null>(null);

  const { data: s, error } = useQuery({
    queryKey: key,
    queryFn: () => alertsApi.get(companyId as string, projectId),
    enabled: !!companyId,
    staleTime: STALE.list,
  });
  const put = (next: AlertSettings) => queryClient.setQueryData(key, next);

  const update = useMutation({
    mutationFn: (v: {
      change: { enabled?: boolean; warnings?: boolean; mute?: '1h' | '24h' | 'off' };
      done?: string;
    }) => alertsApi.update(companyId as string, projectId, v.change),
    onSuccess: (next, v) => {
      put(next);
      if (v.done) toast.success(v.done);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const test = useMutation({
    mutationFn: (channelId: string) => alertsApi.test(companyId as string, projectId, channelId),
    onSuccess: (r) =>
      toast.success(
        r.delivered != null
          ? `Sent. It rang ${r.delivered} phone${r.delivered === 1 ? '' : 's'}.`
          : 'Test sent. Check that it arrived.',
      ),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const removeChannel = useMutation({
    mutationFn: (channelId: string) =>
      alertsApi.removeChannel(companyId as string, projectId, channelId),
    onSuccess: (_, channelId) =>
      s && put({ ...s, channels: s.channels.filter((c) => c.id !== channelId) }),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const reenable = useMutation({
    mutationFn: (channelId: string) =>
      alertsApi.setChannel(companyId as string, projectId, channelId, true),
    onSuccess: (r) =>
      s && put({ ...s, channels: s.channels.map((c) => (c.id === r.channel.id ? r.channel : c)) }),
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (!s) {
    return (
      <View className="gap-3">
        <Title />
        <Text className={`text-base ${error ? 'text-destructive' : 'text-muted-foreground'}`}>
          {error ? errorMessage(error) : 'Loading alerts…'}
        </Text>
      </View>
    );
  }

  const edit = s.canEdit;
  const busy = update.isPending;
  const muted = isMuted(s.mutedUntil);

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Title />
        <Switch
          accessibilityLabel="Alerts"
          value={s.enabled}
          disabled={!edit || busy}
          onValueChange={(on) => update.mutate({ change: { enabled: on } })}
        />
      </View>
      <Text className="text-base text-muted-foreground">
        One message when it starts and one when it works again, with a prompt to hand your AI. If
        the problem is on our side, we fix it first and only tell you if it takes more than 15
        minutes.
      </Text>

      {s.enabled ? (
        <>
          <View className="border border-border bg-card">
            <View className="min-h-[56px] flex-row items-center gap-3 px-3 py-2">
              <Mail size={18} color={colors.mutedForeground} />
              <View className="flex-1">
                <Text className="text-base text-foreground" numberOfLines={1}>
                  {s.owner.email ?? 'The app’s creator'}
                </Text>
                <Text className="text-xs text-muted-foreground">
                  Email · the app’s creator, always
                </Text>
              </View>
              {edit ? <Quiet label="Send test" onPress={() => test.mutate('owner')} /> : null}
            </View>
            {s.channels.map((c) => (
              <ChannelRow
                key={c.id}
                channel={c}
                edit={edit}
                onTest={() => test.mutate(c.id)}
                onReenable={() => reenable.mutate(c.id)}
                onRemove={() =>
                  confirm({
                    title: `Remove ${c.label}?`,
                    body: 'It stops hearing when this app breaks.',
                    cta: 'Remove',
                    destructive: true,
                    onConfirm: () => removeChannel.mutate(c.id),
                  })
                }
              />
            ))}
          </View>

          {edit && !adding ? (
            <View className="gap-2">
              <Button variant="outline" className="self-start" onPress={() => setAdding('email')}>
                Add an email
              </Button>
              <Button variant="outline" className="self-start" onPress={() => setAdding('webhook')}>
                Slack, Discord or webhook
              </Button>
              <Button variant="outline" className="self-start" onPress={() => setAdding('m91')}>
                Ring my phone
              </Button>
            </View>
          ) : null}
          {edit && adding ? (
            <AddChannel
              type={adding}
              projectId={projectId}
              onCancel={() => setAdding(null)}
              onAdded={(c) => {
                put({ ...s, channels: [...s.channels, c] });
                setAdding(null);
              }}
            />
          ) : null}

          <View className="mt-2 flex-row items-center gap-3 border-t border-border pt-4">
            <Switch
              accessibilityLabel="Also tell me when it runs out of memory or doesn’t start for a visitor"
              value={s.warnings}
              disabled={!edit || busy}
              onValueChange={(on) => update.mutate({ change: { warnings: on } })}
            />
            <Text className="flex-1 text-base text-foreground">
              Also tell me when it runs out of memory or doesn’t start for a visitor
            </Text>
          </View>

          {muted ? (
            <View className="flex-row flex-wrap items-center gap-x-3">
              <Text className="text-sm text-muted-foreground">
                Muted until {formatDateTime(s.mutedUntil)}.
              </Text>
              {edit ? (
                <Quiet
                  label="Unmute"
                  onPress={() =>
                    update.mutate({ change: { mute: 'off' }, done: 'Alerts are back on' })
                  }
                />
              ) : null}
            </View>
          ) : edit ? (
            <View className="gap-1">
              <Text className="text-sm text-muted-foreground">
                Working on it and don’t want alerts?
              </Text>
              <View className="flex-row gap-4">
                <Quiet
                  label="Mute 1 hour"
                  onPress={() =>
                    update.mutate({ change: { mute: '1h' }, done: 'Muted for an hour' })
                  }
                />
                <Quiet
                  label="Mute 24 hours"
                  onPress={() =>
                    update.mutate({ change: { mute: '24h' }, done: 'Muted for 24 hours' })
                  }
                />
              </View>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/** Muted until a time still ahead. Outside the component, because it reads the clock. */
function isMuted(until: string | null): boolean {
  return !!until && new Date(until).getTime() > Date.now();
}

function Title() {
  return (
    <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
      Alerts
    </Text>
  );
}

/** A quiet text button for a small action on a row. */
function Quiet({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      onPress={onPress}
      className="min-h-[40px] justify-center active:opacity-70"
    >
      <Text className="text-sm font-medium text-foreground">{label}</Text>
    </Pressable>
  );
}

function ChannelRow({
  channel: c,
  edit,
  onTest,
  onReenable,
  onRemove,
}: {
  channel: AlertChannel;
  edit: boolean;
  onTest: () => void;
  onReenable: () => void;
  onRemove: () => void;
}) {
  const colors = useColors();
  const Icon = c.type === 'email' ? Mail : c.type === 'm91' ? Phone : Webhook;
  const kind =
    c.type === 'email'
      ? 'Email'
      : c.type === 'm91'
        ? 'Rings phones in this M91 channel'
        : c.format === 'slack'
          ? 'Slack'
          : c.format === 'discord'
            ? 'Discord'
            : 'Webhook';
  return (
    <View className="min-h-[56px] flex-row items-center gap-3 border-t border-border px-3 py-2">
      <Icon size={18} color={colors.mutedForeground} />
      <View className="flex-1">
        <Text className="text-base text-foreground" numberOfLines={1}>
          {c.label}
        </Text>
        <Text className="text-xs text-muted-foreground">
          {kind}
          {!c.enabled ? (
            <Text className="text-destructive"> · Off: {c.disabledReason ?? 'turned off'}</Text>
          ) : c.lastError ? (
            <Text className="text-warning"> · {c.lastError}</Text>
          ) : null}
        </Text>
      </View>
      {edit ? (
        <>
          {c.enabled ? (
            <Quiet label="Send test" onPress={onTest} />
          ) : (
            <Quiet label="Turn back on" onPress={onReenable} />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${c.label}`}
            hitSlop={6}
            onPress={onRemove}
            className="h-10 w-9 items-center justify-center active:opacity-70"
          >
            <Trash2 size={18} color={colors.destructive} />
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

function AddChannel({
  type,
  projectId,
  onCancel,
  onAdded,
}: {
  type: AlertChannelType;
  projectId: string;
  onCancel: () => void;
  onAdded: (channel: AlertChannel) => void;
}) {
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const [value, setValue] = useState('');
  // A generic webhook's signing secret is in this one answer and never again.
  const [secret, setSecret] = useState<{ value: string; channel: AlertChannel } | null>(null);

  const add = useMutation({
    mutationFn: () => alertsApi.addChannel(companyId as string, projectId, type, value.trim()),
    onSuccess: (r) => {
      toast.success(type === 'm91' ? `Connected to "${r.channel.label}"` : 'Added');
      if (r.signingSecret) setSecret({ value: r.signingSecret, channel: r.channel });
      else onAdded(r.channel);
    },
  });

  if (secret) {
    return (
      <View className="gap-2 border border-border bg-card p-3">
        <Text className="text-base font-semibold text-foreground">For developers</Text>
        <Text className="text-sm text-muted-foreground">
          This webhook’s signing secret is shown only now. Details are in the docs under Alerts.
        </Text>
        <Text className="font-mono text-sm text-foreground" selectable>
          {secret.value}
        </Text>
        <View className="flex-row gap-2">
          <Button
            variant="outline"
            onPress={() =>
              Clipboard.setStringAsync(secret.value).then(
                () => toast.success('Copied'),
                () => toast.error('Couldn’t copy'),
              )
            }
          >
            Copy
          </Button>
          <Button variant="ghost" onPress={() => onAdded(secret.channel)}>
            Done
          </Button>
        </View>
      </View>
    );
  }

  const placeholder =
    type === 'email'
      ? 'name@company.com'
      : type === 'webhook'
        ? 'Paste a Slack, Discord or webhook URL'
        : 'Paste the M91 channel link';

  return (
    <View className="gap-2 border border-border bg-card p-3">
      {type === 'm91' ? (
        <View className="gap-1">
          <Text className="text-base font-medium text-foreground">
            Get a call when this app goes down
          </Text>
          <Text className="text-sm text-muted-foreground">
            1. Install M91 (
            <Text className="underline" onPress={() => void Linking.openURL(M91_IOS)}>
              iPhone
            </Text>{' '}
            ·{' '}
            <Text className="underline" onPress={() => void Linking.openURL(M91_ANDROID)}>
              Android
            </Text>
            ){'\n'}2. Create a channel and add whoever should answer{'\n'}3. Tap ✈ on the channel,
            copy the link and paste it here
          </Text>
          <Text className="text-sm text-muted-foreground">
            You’ll be asked when this app goes down, or keeps crashing: I’ll handle it / Seen.
          </Text>
          <Text className="text-sm text-muted-foreground">
            Everyone in the channel needs M91 installed and the invite accepted, or their phone
            stays silent.
          </Text>
        </View>
      ) : null}
      {type === 'webhook' ? (
        <Text className="text-sm text-muted-foreground">
          A Slack or Discord channel webhook gets a readable message. Any other URL gets a signed
          message your own tool can read.
        </Text>
      ) : null}
      <TextInput
        value={value}
        onChangeText={setValue}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        accessibilityLabel={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={type === 'email' ? 'email-address' : 'url'}
        className="min-h-[44px] border border-input bg-background px-3 text-base text-foreground"
      />
      {add.isError ? (
        <Text accessibilityRole="alert" className="text-sm text-destructive">
          {errorMessage(add.error)}
        </Text>
      ) : null}
      <View className="flex-row gap-2">
        <Button busy={add.isPending} disabled={!value.trim()} onPress={() => add.mutate()}>
          {add.isPending ? 'Checking…' : type === 'm91' ? 'Connect' : 'Add'}
        </Button>
        <Button variant="ghost" onPress={onCancel}>
          Cancel
        </Button>
      </View>
    </View>
  );
}
