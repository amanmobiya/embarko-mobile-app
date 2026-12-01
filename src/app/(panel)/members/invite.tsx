import { useMutation } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { useState } from 'react';
import { Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';

import { capture } from '@/core/analytics/posthog';
import { membersApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useActiveWorkspace, useSession } from '@/core/auth/session';
import { keys } from '@/core/query/keys';
import { queryClient } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { refreshMembers, useInviteLink, useIsOwner } from '@/features/members/hooks';
import {
  ACCESS_LABELS,
  EMAIL_RE,
  LEVELS,
  parseEmails,
  ROLE_HINTS,
  ROLE_LABELS,
  RULE_HINTS,
  RULE_LABELS,
} from '@/features/members/labels';
import type { AccessLevel, InviteLink, InviteLinkRule, WorkspaceRole } from '@/shared/types';

type SendResult = { email: string; ok: boolean; message?: string };

/**
 * Invite members: by email, one or many, with a role and access; or with the
 * workspace's invite link, shared through the phone's own share sheet (after
 * the web panel's InviteDialog and InviteLink).
 */
export default function InviteSheet() {
  const router = useSafeRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const companyId = useSession((s) => s.activeCompanyId);
  const workspace = useActiveWorkspace()?.companyName || 'your workspace';
  const isOwner = useIsOwner();
  const [emails, setEmails] = useState('');
  const [role, setRole] = useState<WorkspaceRole>('member');
  const [access, setAccess] = useState<AccessLevel>('use');
  const [results, setResults] = useState<SendResult[] | null>(null);

  const list = parseEmails(emails);
  const bad = list.filter((e) => !EMAIL_RE.test(e));
  // Only an Owner may invite another Owner.
  const roles: WorkspaceRole[] = isOwner
    ? ['member', 'admin', 'billing', 'owner']
    : ['member', 'admin', 'billing'];

  const send = useMutation({
    mutationFn: async () => {
      if (!companyId) return [];
      const choice = role === 'member' ? { role, access } : { role };
      // One at a time, so each address gets its own answer.
      const out: SendResult[] = [];
      for (const email of list) {
        try {
          await membersApi.invite(companyId, { email, ...choice });
          capture('member_invited', { via: 'members' });
          out.push({ email, ok: true });
        } catch (e) {
          out.push({ email, ok: false, message: errorMessage(e) });
        }
      }
      return out;
    },
    onSuccess: (out) => {
      setResults(out);
      if (out.every((r) => r.ok)) setEmails('');
    },
    onSettled: () => refreshMembers(companyId),
  });

  const sent = results?.filter((r) => r.ok).length ?? 0;

  return (
    <ScrollView
      className="bg-card"
      contentContainerClassName="gap-3 px-5 pt-8"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
        Invite members to {workspace}
      </Text>

      {results ? (
        <View className="gap-1 border border-border p-3">
          <Text className="text-base font-semibold text-foreground">
            {sent === results.length
              ? sent === 1
                ? 'Invite sent'
                : 'Invites sent'
              : `${sent} of ${results.length} sent`}
          </Text>
          {results.map((r) => (
            <Text key={r.email} className="text-sm text-foreground">
              {r.email}{' '}
              <Text className={r.ok ? 'text-muted-foreground' : 'text-destructive'}>
                {r.ok ? 'They’ll get an email to join.' : r.message}
              </Text>
            </Text>
          ))}
        </View>
      ) : null}

      <TextInput
        value={emails}
        onChangeText={(text) => {
          setEmails(text);
          setResults(null);
        }}
        placeholder="asha@company.com, ravi@company.com"
        placeholderTextColor={colors.mutedForeground}
        accessibilityLabel="Emails to invite"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        multiline
        textAlignVertical="top"
        className="min-h-[72px] border border-input bg-background p-3 text-base text-foreground"
      />
      <Text className="text-sm text-muted-foreground">
        {bad.length
          ? `Not an email: ${bad.join(', ')}`
          : list.length > 1
            ? `${list.length} members`
            : 'Separate several with commas.'}
      </Text>

      <Text className="mt-2 text-sm font-semibold uppercase text-faint">Workspace role</Text>
      <Chips options={roles} value={role} label={(r) => ROLE_LABELS[r]} onChange={setRole} />
      <Text className="text-sm text-muted-foreground">{ROLE_HINTS[role]}</Text>

      {role === 'member' ? (
        <>
          <Text className="mt-2 text-sm font-semibold uppercase text-faint">Access</Text>
          <Chips
            options={LEVELS}
            value={access}
            label={(l) => ACCESS_LABELS[l]}
            onChange={setAccess}
          />
          <Text className="text-sm text-muted-foreground">Includes apps added later.</Text>
        </>
      ) : null}

      {send.isError ? (
        <Text accessibilityRole="alert" className="text-base text-destructive">
          {errorMessage(send.error)}
        </Text>
      ) : null}
      <Button
        busy={send.isPending}
        disabled={list.length === 0 || bad.length > 0}
        onPress={() => send.mutate()}
      >
        {send.isPending ? 'Sending…' : list.length > 1 ? 'Send invites' : 'Send invite'}
      </Button>

      <View className="my-3 h-px bg-border" />
      <LinkSection />

      <Button variant="ghost" onPress={() => router.back()}>
        Done
      </Button>
    </ScrollView>
  );
}

function Chips<T extends string>({
  options,
  value,
  label,
  onChange,
}: {
  options: readonly T[];
  value: T;
  label: (v: T) => string;
  onChange: (v: T) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o)}
            className={`min-h-[40px] justify-center border px-3 active:opacity-70 ${
              on ? 'border-foreground bg-foreground' : 'border-border'
            }`}
          >
            <Text className={`text-sm font-medium ${on ? 'text-background' : 'text-foreground'}`}>
              {label(o)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The workspace's invite link: make it, share it, say who may use it, reset it or turn it off. */
function LinkSection() {
  const companyId = useSession((s) => s.activeCompanyId);
  const workspace = useActiveWorkspace()?.companyName || 'our workspace';
  const { data: link, isPending, error } = useInviteLink(true);
  const put = (next: InviteLink | null) =>
    queryClient.setQueryData(keys.inviteLink(companyId ?? 'none'), next);

  const run = useMutation({
    mutationFn: (v: { call: () => Promise<{ link: InviteLink | null }>; done?: string }) =>
      v.call(),
    onSuccess: (r, v) => {
      put(r.link);
      if (v.done) toast.success(v.done);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const share = (url: string) =>
    Share.share({ message: `Join ${workspace} on Embarko: ${url}` }).catch(() => {});
  const copy = (url: string) =>
    Clipboard.setStringAsync(url).then(
      () => {
        capture('invite_link_copied');
        toast.success('Invite link copied');
      },
      () => toast.error('Couldn’t copy'),
    );

  if (!companyId) return null;

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
        Invite link
      </Text>
      {isPending ? (
        <Text className="text-base text-muted-foreground">Loading invite link…</Text>
      ) : error ? (
        <Text accessibilityRole="alert" className="text-base text-destructive">
          {errorMessage(error)}
        </Text>
      ) : !link ? (
        <Button
          variant="outline"
          busy={run.isPending}
          onPress={() =>
            run.mutate({
              call: async () => {
                const made = await membersApi.ensureLink(companyId);
                void share(made.link.url);
                return made;
              },
            })
          }
        >
          {run.isPending ? 'Making link…' : 'Create and share link'}
        </Button>
      ) : (
        <>
          <Text className="border border-border p-3 text-sm text-muted-foreground" selectable>
            {link.url}
          </Text>
          <View className="flex-row gap-2">
            <Button onPress={() => void share(link.url)}>Share link</Button>
            <Button variant="outline" onPress={() => void copy(link.url)}>
              Copy
            </Button>
          </View>

          <Text className="mt-1 text-sm font-semibold uppercase text-faint">Who can use it</Text>
          <Chips<InviteLinkRule>
            options={
              link.rule === 'invite_only'
                ? ['anyone', 'domain', 'invite_only']
                : ['anyone', 'domain']
            }
            value={link.rule}
            label={(r) => RULE_LABELS[r]}
            onChange={(rule) =>
              run.mutate({ call: () => membersApi.updateLink(companyId, { rule }) })
            }
          />
          <Text className="text-sm text-muted-foreground">{RULE_HINTS[link.rule]}</Text>
          {link.rule === 'domain' ? (
            <Text className="text-sm text-muted-foreground">
              {link.domains.length
                ? `Allowed: ${link.domains.join(', ')}`
                : 'No work email domains are allowed yet. Add them on the website.'}
            </Text>
          ) : null}

          <Text className="text-sm text-muted-foreground">
            {link.uses === 0
              ? 'Not used yet'
              : `Used ${link.uses} ${link.uses === 1 ? 'time' : 'times'}`}
            . You can change anyone’s access after they join.
          </Text>
          <View className="flex-row gap-5">
            <Quiet
              label="Reset link"
              onPress={() =>
                confirm({
                  title: 'Reset the invite link?',
                  body: 'The old link stops working. Anyone you sent it to needs the new one.',
                  cta: 'Reset link',
                  destructive: true,
                  onConfirm: () =>
                    run.mutate({
                      call: () => membersApi.resetLink(companyId),
                      done: 'New invite link ready',
                    }),
                })
              }
            />
            <Quiet
              label="Turn off"
              danger
              onPress={() =>
                confirm({
                  title: 'Turn the invite link off?',
                  body: 'Nobody can join with it until you make a new one.',
                  cta: 'Turn off',
                  destructive: true,
                  onConfirm: () => run.mutate({ call: () => membersApi.disableLink(companyId) }),
                })
              }
            />
          </View>
        </>
      )}
    </View>
  );
}

function Quiet({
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
