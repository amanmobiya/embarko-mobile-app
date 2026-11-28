import { ActivityIndicator, Pressable, Text } from 'react-native';

import type { CopyPhase } from '@/core/prompt/useCopyPrompt';

import { cn } from './cn';
import { useColors } from './colors';
import { Check, WandSparkles } from './icons';

/**
 * The button on every "copy a prompt for your AI" action, and only on those:
 * the magic wand, so the one action that hands work to an AI looks the same
 * everywhere (after the web panel's CopyPromptButton).
 */
type Props = {
  phase: CopyPhase;
  label: string;
  copiedLabel?: string;
  onPress: () => void;
  className?: string;
};

export function PromptButton({ phase, label, copiedLabel = 'Copied', onPress, className }: Props) {
  const colors = useColors();
  const busy = phase === 'working';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy }}
      disabled={busy}
      onPress={onPress}
      className={cn(
        'min-h-[48px] flex-row items-center justify-center gap-2 bg-primary px-5 active:opacity-80',
        className,
      )}
    >
      {phase === 'copied' ? (
        <Check size={18} color={colors.primaryForeground} />
      ) : busy ? (
        <ActivityIndicator size="small" color={colors.primaryForeground} />
      ) : (
        <WandSparkles size={18} color={colors.primaryForeground} />
      )}
      <Text className="text-base font-semibold text-primary-foreground">
        {phase === 'copied' ? copiedLabel : busy ? 'Working…' : label}
      </Text>
    </Pressable>
  );
}
