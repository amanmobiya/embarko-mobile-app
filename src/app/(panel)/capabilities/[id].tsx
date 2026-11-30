import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { integrationsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { useCopyPrompt } from '@/core/prompt/useCopyPrompt';
import { useColors } from '@/core/ui/colors';
import { Check, ExternalLink, WandSparkles } from '@/core/ui/icons';
import { CapabilityIcon } from '@/features/capabilities/icons';
import { usePayg } from '@/features/capabilities/usePayg';
import { CAPABILITIES, capabilityPrompt, type Capability } from '@/shared/capabilities';

/**
 * One capability: every sentence to try, each with its own Copy prompt (after
 * the web panel's CapabilityDetail). For pay as you use: the one way out,
 * Every run, and the credit.
 */
export default function CapabilitySheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const companyId = useSession((s) => s.activeCompanyId);
  const payg = usePayg();
  const cap = CAPABILITIES.find((c) => c.id === id);

  // The link signs the member in and expires, so it is asked for on the tap,
  // opened at once and never kept.
  const everyRun = useMutation({
    mutationFn: () => integrationsApi.consoleUrl(companyId as string),
    onSuccess: ({ url }) => void WebBrowser.openBrowserAsync(url).catch(() => {}),
  });

  if (!cap) return <View className="h-24 bg-card" />;
  const usable = cap.group === 'included' || payg.on;

  return (
    <ScrollView
      className="bg-card"
      contentContainerClassName="gap-3 px-5 pt-8"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center border border-border bg-elevated">
          <CapabilityIcon id={cap.id} size={20} color={colors.foreground} />
        </View>
        <Text accessibilityRole="header" className="flex-1 text-2xl font-bold text-foreground">
          {cap.name}
        </Text>
      </View>
      <Text className="text-base text-muted-foreground">{cap.line}</Text>

      <Text className="mt-2 text-sm font-semibold uppercase text-faint">Ask your AI</Text>
      <View className="border-t border-border">
        {cap.asks.map((ask) => (
          <AskRow key={ask} cap={cap} ask={ask} usable={usable} />
        ))}
      </View>
      {!usable ? (
        <Text className="text-base text-muted-foreground">
          Pay as you use is off for this workspace.
        </Text>
      ) : null}

      {cap.group === 'payg' ? (
        <View className="mt-2 flex-row items-center justify-between gap-3">
          {payg.on ? (
            <Pressable
              accessibilityRole="link"
              disabled={everyRun.isPending}
              onPress={() => everyRun.mutate()}
              className="min-h-[40px] flex-row items-center gap-1 active:opacity-70"
            >
              <Text className="text-sm font-medium text-foreground underline">
                {everyRun.isPending ? 'Opening…' : 'Every run'}
              </Text>
              <ExternalLink size={13} color={colors.foreground} />
            </Pressable>
          ) : (
            <View />
          )}
          <Text className="text-sm text-muted-foreground">Runs on viaSocket</Text>
        </View>
      ) : null}
      {everyRun.isError ? (
        <Text accessibilityRole="alert" className="text-base text-destructive">
          {errorMessage(everyRun.error)}
        </Text>
      ) : null}
    </ScrollView>
  );
}

function AskRow({ cap, ask, usable }: { cap: Capability; ask: string; usable: boolean }) {
  const colors = useColors();
  const prompt = useCopyPrompt({
    event: { name: 'capability_prompt_copied', props: { capability: cap.id } },
    build: () => capabilityPrompt(cap, ask),
  });
  const copied = prompt.phase === 'copied';
  const CopyIcon = copied ? Check : WandSparkles;
  return (
    <View className="gap-1 border-b border-border py-3">
      <Text className="text-base italic text-foreground">“{ask}”</Text>
      {usable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Copy prompt: ${ask}`}
          onPress={() => void prompt.copy()}
          className="min-h-[36px] flex-row items-center gap-1.5 self-start active:opacity-70"
        >
          <CopyIcon size={14} color={colors.foreground} />
          <Text className="text-sm font-medium text-foreground">
            {copied ? 'Paste in your AI' : 'Copy prompt'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
