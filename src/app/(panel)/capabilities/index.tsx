import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCopyPrompt } from '@/core/prompt/useCopyPrompt';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { Check, ChevronRight, WandSparkles } from '@/core/ui/icons';
import { CapabilityIcon } from '@/features/capabilities/icons';
import { usePayg } from '@/features/capabilities/usePayg';
import {
  CAPABILITIES,
  CAPABILITY_GROUPS,
  capabilityPrompt,
  type Capability,
} from '@/shared/capabilities';

/**
 * Capabilities: what every app in the workspace can do (after the web panel's
 * Capabilities). Two groups: Included, which is on for every app, and Pay as
 * you use, which one workspace switch turns on.
 *
 * A card teaches the sentence to say to an AI. Tapping it opens every
 * sentence; the wand copies the first at once. The card names the outcome,
 * never the engine.
 *
 * Words first: the whole list is in the app, so it is on screen in the first
 * frame. Only the pay-as-you-use switch is read from the API.
 */
export default function CapabilitiesScreen() {
  const router = useSafeRouter();
  const payg = usePayg();

  function askTurnOff() {
    confirm({
      title: 'Turn off pay as you use?',
      body: 'Apps that use it stop connecting to other apps and AI after their next update. What their users built is kept, and comes back when you turn it on again.',
      cta: 'Turn off',
      destructive: true,
      onConfirm: payg.turnOff,
    });
  }

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <ScrollView contentContainerClassName="pb-10 pt-6">
        <Text accessibilityRole="header" className="px-5 text-3xl font-bold text-foreground">
          Everything your apps can do. Already here.
        </Text>

        {CAPABILITY_GROUPS.map((group) => (
          <View key={group.id} className="mt-8">
            <View className="min-h-[40px] flex-row items-center justify-between gap-3 px-5">
              <Text
                accessibilityRole="header"
                className="text-sm font-semibold uppercase text-faint"
              >
                {group.label}
              </Text>
              {group.id === 'payg' ? <PaygState payg={payg} /> : null}
            </View>
            {group.id === 'payg' && payg.error ? (
              <Text accessibilityRole="alert" className="px-5 pb-2 text-base text-destructive">
                {payg.error}
              </Text>
            ) : null}

            <View className="border-t border-border">
              {CAPABILITIES.filter((c) => c.group === group.id).map((cap) => (
                <CapabilityRow
                  key={cap.id}
                  cap={cap}
                  usable={cap.group === 'included' || payg.on}
                  onOpen={() =>
                    router.push({ pathname: '/capabilities/[id]', params: { id: cap.id } })
                  }
                />
              ))}
            </View>

            {group.id === 'payg' && payg.on && payg.canChange ? (
              <Pressable
                accessibilityRole="button"
                disabled={payg.busy}
                onPress={askTurnOff}
                className="min-h-[44px] justify-center self-start px-5 active:opacity-70"
              >
                <Text className="text-sm text-muted-foreground underline">
                  Turn off pay as you use
                </Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Beside "Pay as you use": on, a way to turn it on, or who can. */
function PaygState({ payg }: { payg: ReturnType<typeof usePayg> }) {
  if (payg.state === null) return <Text className="text-sm text-muted-foreground">Checking…</Text>;
  if (payg.state === 'unavailable') {
    return <Text className="text-sm text-muted-foreground">Not available here yet.</Text>;
  }
  if (payg.on) return <Text className="text-sm font-medium text-foreground">On</Text>;
  if (payg.canChange) {
    return (
      <Button busy={payg.busy} onPress={payg.turnOn}>
        {payg.busy ? 'Turning on…' : 'Turn on'}
      </Button>
    );
  }
  if (payg.asked) return <Text className="shrink text-sm text-muted-foreground">{payg.asked}</Text>;
  return (
    <View className="shrink flex-row flex-wrap items-center justify-end gap-x-1">
      <Text className="text-sm text-muted-foreground">An Owner turns these on.</Text>
      <Pressable
        accessibilityRole="button"
        disabled={payg.busy}
        hitSlop={8}
        onPress={payg.askOwners}
        className="min-h-[40px] justify-center active:opacity-70"
      >
        <Text className="text-sm font-medium text-foreground underline">
          {payg.busy ? 'Asking…' : 'Ask them'}
        </Text>
      </Pressable>
    </View>
  );
}

/** One capability: its outcome, one line, and the first sentence to say. */
function CapabilityRow({
  cap,
  usable,
  onOpen,
}: {
  cap: Capability;
  usable: boolean;
  onOpen: () => void;
}) {
  const colors = useColors();
  const prompt = useCopyPrompt({
    event: { name: 'capability_prompt_copied', props: { capability: cap.id } },
    build: () => capabilityPrompt(cap),
  });
  const copied = prompt.phase === 'copied';
  const CopyIcon = copied ? Check : WandSparkles;

  return (
    <View className="flex-row gap-4 border-b border-border px-5 py-4">
      <View className="h-9 w-9 items-center justify-center border border-border bg-elevated">
        <CapabilityIcon id={cap.id} size={18} color={colors.foreground} />
      </View>
      <View className="flex-1 gap-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${cap.name}. ${cap.line}`}
          onPress={onOpen}
          className="flex-row items-center gap-2 active:opacity-70"
        >
          <View className="flex-1 gap-1">
            <Text className="text-base font-bold text-foreground">{cap.name}</Text>
            <Text className="text-sm text-muted-foreground">{cap.line}</Text>
          </View>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </Pressable>
        {usable ? (
          <View className="mt-1.5 gap-1">
            <Text className="text-sm italic text-foreground">“{cap.asks[0]}”</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Copy prompt: ${cap.asks[0]}`}
              onPress={() => void prompt.copy()}
              className="min-h-[36px] flex-row items-center gap-1.5 self-start active:opacity-70"
            >
              <CopyIcon size={14} color={colors.foreground} />
              <Text className="text-sm font-medium text-foreground">
                {copied ? 'Paste in your AI' : 'Copy prompt'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}
