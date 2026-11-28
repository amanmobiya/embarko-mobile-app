import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { AppState } from '@/shared/status';

import { cn } from './cn';

/**
 * An app's state: a dot and the product's word for it. After the web panel's
 * HealthPill. The word and tone always come from src/shared/status.ts, so no
 * screen invents its own name for a state.
 *
 * Colour is never the only signal: the word is always there, on screen or for
 * a screen reader.
 */
const TEXT = {
  live: 'text-success-ink',
  offline: 'text-muted-foreground',
  attention: 'text-destructive',
} as const;

const DOT = {
  live: 'bg-success',
  offline: 'bg-faint',
  attention: 'bg-destructive',
} as const;

type Props = {
  state: AppState;
  /** Building or starting: the dot pulses, because the state is about to change. */
  working?: boolean;
  /** False: the word is for screen readers only (a Live app is just a green dot). */
  showWord?: boolean;
  className?: string;
};

export function StatusPill({ state, working = false, showWord = true, className }: Props) {
  return (
    <View
      accessible
      accessibilityLabel={working ? `${state.label}, in progress` : state.label}
      className={cn('flex-row items-center gap-1.5', className)}
    >
      {working ? <Pulse /> : <View className={cn('h-2 w-2 rounded-full', DOT[state.tone])} />}
      {showWord ? (
        <Text
          className={cn('text-sm font-medium', working ? 'text-foreground' : TEXT[state.tone])}
          numberOfLines={1}
        >
          {state.label}
        </Text>
      ) : null}
    </View>
  );
}

/** A ring growing out of the dot. Still, for anyone who asked for less motion. */
function Pulse() {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    progress.set(
      withRepeat(withTiming(1, { duration: 1200, easing: Easing.out(Easing.quad) }), -1, false),
    );
    return () => cancelAnimation(progress);
  }, [reduced, progress]);

  const ring = useAnimatedStyle(() => ({
    opacity: 0.6 * (1 - progress.get()),
    transform: [{ scale: 1 + progress.get() * 1.4 }],
  }));

  return (
    <View className="h-2.5 w-2.5 items-center justify-center">
      {reduced ? null : (
        <Animated.View style={ring} className="absolute h-2.5 w-2.5 rounded-full bg-primary" />
      )}
      <View className="h-2 w-2 rounded-full bg-primary" />
    </View>
  );
}
