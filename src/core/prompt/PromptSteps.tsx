import { Text, View } from 'react-native';

import { PromptButton } from '@/core/ui/PromptButton';

import type { useCopyPrompt } from './useCopyPrompt';

/**
 * One button, Copy Embarko prompt, and the steps that follow it. No form, no
 * name field, no upload (hostnsoft CLAUDE.md §2). Used wherever the member
 * hands a deploy or an update to their AI.
 */
type Props = {
  prompt: ReturnType<typeof useCopyPrompt>;
  steps: readonly string[];
};

export function PromptSteps({ prompt, steps }: Props) {
  const { phase, note, failed, copy } = prompt;
  return (
    <View className="gap-4">
      <PromptButton phase={phase} label="Copy Embarko prompt" onPress={() => void copy()} />

      {phase === 'copied' ? (
        <Text accessibilityLiveRegion="polite" className="text-sm text-muted-foreground">
          Prompt copied. Paste it into your AI.
        </Text>
      ) : null}
      {note ? <Text className="text-sm text-muted-foreground">{note}</Text> : null}
      {failed ? (
        <Text accessibilityRole="alert" className="text-sm text-destructive">
          Couldn’t copy the prompt. Try again.
        </Text>
      ) : null}

      <View className="gap-2">
        {steps.map((step, i) => (
          <View key={step} className="flex-row items-center gap-3">
            <Text className="w-5 text-base font-semibold text-faint">{i + 1}.</Text>
            <Text className="flex-1 text-base text-foreground">{step}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
