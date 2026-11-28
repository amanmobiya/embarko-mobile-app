import { useMutation, useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { toast } from 'sonner-native';

import { domainsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { keys } from '@/core/query/keys';
import { queryClient, STALE } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { ArrowUpRight, Copy } from '@/core/ui/icons';
import { normalizeDomain } from '@/features/app-detail/domain';
import { useAppCan, useProject } from '@/features/app-detail/hooks';
import { EmptyNote, ErrorLine, PageFrame } from '@/features/app-detail/PageFrame';
import { appUrl } from '@/shared/site';
import type { Domain, DomainInstructions } from '@/shared/types';

/**
 * Address and domain: the app's own address, and its custom domains (after
 * the web panel's Domain page). Adding a domain only records it and shows the
 * one DNS record to create; nothing is live until Check it finds that record.
 */
export default function DomainPage() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const { project } = useProject(projectId);
  const { settled } = usePermissions();
  const canChange = useAppCan(projectId)('app.settings');
  const [draft, setDraft] = useState('');
  const key = keys.domains(companyId ?? 'none', projectId);

  const list = useQuery({
    queryKey: key,
    queryFn: () => domainsApi.list(companyId as string, projectId),
    enabled: !!companyId,
    staleTime: STALE.list,
  });
  const domains = list.data;

  // Replace one row in place, so a check doesn't cost a full reload.
  const merge = (next: Partial<Domain> & { domain: string }) =>
    queryClient.setQueryData<Domain[]>(key, (rows) =>
      (rows ?? []).map((d) => (d.domain === next.domain ? { ...d, ...next } : d)),
    );

  /* The list leaves the DNS record out, so a domain added on an earlier visit
     arrives without one. A check is safe to repeat and its "not ready" answer
     carries the record, so that is how it is read back, once per domain. Good
     news (it went live meanwhile) is shown; "not ready" only fills in the
     record, so nobody is greeted with a failure they didn't cause. */
  const asked = useRef(new Set<string>());
  const [noRecord, setNoRecord] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (!companyId || !domains || !canChange || !settled) return;
    for (const d of domains) {
      if (d.status === 'active' || d.instructions || asked.current.has(d.domain)) continue;
      asked.current.add(d.domain);
      domainsApi.verify(companyId, projectId, d.domain).then(
        (checked) =>
          merge(
            checked.status === 'active'
              ? checked
              : { domain: checked.domain, instructions: checked.instructions },
          ),
        () => setNoRecord((m) => ({ ...m, [d.domain]: true })),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, projectId, domains, canChange, settled]);

  const add = useMutation({
    mutationFn: (domain: string) => domainsApi.register(companyId as string, projectId, domain),
    onSuccess: (created) => {
      asked.current.add(created.domain);
      queryClient.setQueryData<Domain[]>(key, (rows) => [
        ...(rows ?? []).filter((d) => d.domain !== created.domain),
        created,
      ]);
      setDraft('');
    },
  });
  const check = useMutation({
    mutationFn: (domain: string) => domainsApi.verify(companyId as string, projectId, domain),
    onSuccess: (checked) => merge(checked),
  });
  const remove = useMutation({
    mutationFn: (domain: string) => domainsApi.remove(companyId as string, projectId, domain),
    onSuccess: (_, domain) =>
      queryClient.setQueryData<Domain[]>(key, (rows) =>
        (rows ?? []).filter((d) => d.domain !== domain),
      ),
  });

  function askRemove(d: Domain) {
    confirm({
      title: `Remove ${d.domain}?`,
      body:
        d.status === 'active'
          ? `${d.domain} stops being served right away. The DNS record at your provider is left alone, but adding the domain back here means verifying DNS all over again.`
          : `${d.domain} and its DNS record disappear from this page. You can add it back later, but it will have to verify DNS again from scratch.`,
      cta: 'Remove domain',
      destructive: true,
      dismiss: 'Keep it',
      onConfirm: () => remove.mutate(d.domain),
    });
  }

  const wanted = normalizeDomain(draft);
  const failure = add.error ?? check.error ?? remove.error;

  return (
    <PageFrame title="Address and domain" appName={project?.name}>
      <ScrollView
        contentContainerClassName="gap-4 px-5 pb-10 pt-4"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {project ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => void WebBrowser.openBrowserAsync(appUrl(project.slug)).catch(() => {})}
            className="flex-row items-center gap-1 active:opacity-70"
          >
            <Text className="font-mono text-base text-foreground">{appUrl(project.slug)}</Text>
            <ArrowUpRight size={15} color={colors.mutedForeground} />
          </Pressable>
        ) : null}

        {canChange ? (
          <View className="gap-2">
            <View className="flex-row gap-2">
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="e.g. example.com"
                placeholderTextColor={colors.mutedForeground}
                accessibilityLabel="Your domain"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                returnKeyType="done"
                onSubmitEditing={() => wanted && add.mutate(wanted)}
                className="min-h-[44px] flex-1 border border-input bg-card px-3 font-mono text-base text-foreground"
              />
              <Button busy={add.isPending} disabled={!wanted} onPress={() => add.mutate(wanted)}>
                {add.isPending ? 'Adding…' : 'Add domain'}
              </Button>
            </View>
            <Text className="text-sm text-muted-foreground">
              Both work — a subdomain like app.example.com, or the root domain example.com
            </Text>
          </View>
        ) : null}

        {failure ? (
          <Text accessibilityRole="alert" className="text-base text-destructive">
            {errorMessage(failure)}
          </Text>
        ) : null}

        {!domains ? (
          list.isError ? (
            <ErrorLine>{errorMessage(list.error)}</ErrorLine>
          ) : (
            <Text className="text-base text-muted-foreground">Loading domains…</Text>
          )
        ) : domains.length === 0 ? (
          <View className="-mx-5">
            <EmptyNote title="No custom domain yet">
              {canChange
                ? 'Add one above and we’ll show you the one setting to add where you bought the domain.'
                : undefined}
            </EmptyNote>
          </View>
        ) : (
          domains.map((d) => (
            <DomainCard
              key={d.domain}
              domain={d}
              recovering={
                canChange && d.status !== 'active' && !d.instructions && !noRecord[d.domain]
              }
              checking={check.isPending && check.variables === d.domain}
              onCheck={canChange ? () => check.mutate(d.domain) : undefined}
              onRemove={canChange ? () => askRemove(d) : undefined}
            />
          ))
        )}
      </ScrollView>
    </PageFrame>
  );
}

const STATUS: Record<string, { word: string; text: string }> = {
  active: { word: 'Active', text: 'text-success-ink' },
  pending_dns: { word: 'Pending DNS', text: 'text-warning' },
  // The API's "failed" means DNS doesn't point here yet: a wait, not a fault.
  failed: { word: 'Not resolving yet', text: 'text-warning' },
};

function DomainCard({
  domain,
  recovering,
  checking,
  onCheck,
  onRemove,
}: {
  domain: Domain;
  recovering: boolean;
  checking: boolean;
  onCheck?: () => void;
  onRemove?: () => void;
}) {
  const colors = useColors();
  const live = domain.status === 'active';
  const status = STATUS[domain.status] ?? { word: domain.status, text: 'text-muted-foreground' };

  return (
    <View className="gap-4 border border-border bg-card p-4">
      <View className="flex-row items-center gap-3">
        <Text
          className="shrink font-mono text-base font-semibold text-foreground"
          numberOfLines={1}
        >
          {domain.domain}
        </Text>
        <Text className={`flex-1 text-sm font-medium ${status.text}`}>{status.word}</Text>
        {onRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${domain.domain}`}
            hitSlop={10}
            onPress={onRemove}
            className="min-h-[36px] justify-center active:opacity-70"
          >
            <Text className="text-sm font-medium text-destructive">Remove</Text>
          </Pressable>
        ) : null}
      </View>

      {live ? (
        <Pressable
          accessibilityRole="link"
          onPress={() =>
            void WebBrowser.openBrowserAsync(`https://${domain.domain}`).catch(() => {})
          }
          className="flex-row items-center gap-1 self-start active:opacity-70"
        >
          <Text className="text-base font-semibold text-muted-foreground">
            https://{domain.domain}
          </Text>
          <ArrowUpRight size={14} color={colors.mutedForeground} />
        </Pressable>
      ) : (
        <>
          {domain.error ? <Text className="text-sm text-warning">{domain.error}</Text> : null}
          {domain.instructions ? (
            <DnsRecord record={domain.instructions} />
          ) : recovering ? (
            <Text className="text-sm text-muted-foreground">Loading the DNS record…</Text>
          ) : (
            <Text className="text-sm text-warning">
              Couldn’t load the DNS record for this domain. Press Check it to fetch it again.
            </Text>
          )}
          {onCheck ? (
            <View className="gap-2">
              <Button
                className="self-start"
                busy={checking}
                disabled={recovering}
                onPress={onCheck}
              >
                {checking ? 'Checking…' : 'Check it'}
              </Button>
              <Text className="text-sm text-muted-foreground">
                {domain.status === 'failed'
                  ? 'Not there yet. It can take a while to show up after you save it; check again later.'
                  : 'Press once the record is saved at your DNS provider.'}
              </Text>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

/**
 * The one DNS record to create at the domain's provider. A root domain can be
 * connected two ways when the API offers both; the choice is the member's.
 */
function DnsRecord({ record }: { record: DomainInstructions }) {
  const alias = record.apexAlias;
  const [useAlias, setUseAlias] = useState(!!alias);
  const chosen = alias && useAlias ? alias : record;

  return (
    <View className="gap-3">
      {alias ? (
        <View className="gap-1">
          <Text className="mb-1 text-base font-semibold text-foreground">
            Choose how to connect your root domain
          </Text>
          <Choice
            on={useAlias}
            label="CNAME / ALIAS — use our hostname"
            onPress={() => setUseAlias(true)}
          />
          <Choice
            on={!useAlias}
            label="A record — use an IP address"
            onPress={() => setUseAlias(false)}
          />
        </View>
      ) : null}
      <Text className="text-sm text-muted-foreground">
        {alias && useAlias
          ? 'On Cloudflare, add a CNAME at @. Cloudflare automatically supports this for root domains. At other DNS providers, use ALIAS or ANAME if your provider supports pointing your root domain to an external hostname.'
          : 'Add this record where you manage DNS for this domain.'}
      </Text>
      <View className="border border-border">
        <Field label="Type" value={chosen.type} />
        <Field label="Name" value={alias && useAlias ? '@' : chosen.name} />
        <Field label="Value" value={chosen.value} />
        <Field label="Proxy" value="DNS only" copyable={false} last />
      </View>
    </View>
  );
}

function Choice({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      className="min-h-[44px] flex-row items-center gap-3 active:opacity-70"
    >
      <View className="h-5 w-5 items-center justify-center rounded-full border border-control">
        {on ? <View className="h-2.5 w-2.5 rounded-full bg-foreground" /> : null}
      </View>
      <Text className="flex-1 text-base text-foreground">{label}</Text>
    </Pressable>
  );
}

function Field({
  label,
  value,
  copyable = true,
  last = false,
}: {
  label: string;
  value: string;
  copyable?: boolean;
  last?: boolean;
}) {
  const colors = useColors();
  return (
    <View
      className={`min-h-[52px] flex-row items-center gap-3 px-3 py-2 ${
        last ? '' : 'border-b border-border'
      }`}
    >
      <Text className="w-14 text-xs font-semibold uppercase text-faint">{label}</Text>
      <Text className="flex-1 font-mono text-sm text-foreground" selectable>
        {value}
      </Text>
      {copyable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Copy ${label.toLowerCase()}`}
          hitSlop={8}
          onPress={() =>
            Clipboard.setStringAsync(value).then(
              () => toast.success(`${label} copied`),
              () => toast.error('Couldn’t copy'),
            )
          }
          className="h-9 w-9 items-center justify-center active:opacity-70"
        >
          <Copy size={16} color={colors.mutedForeground} />
        </Pressable>
      ) : null}
    </View>
  );
}
