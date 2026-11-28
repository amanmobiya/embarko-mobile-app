import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

/**
 * The frame every panel screen sits in: the page ground, the safe area, and
 * the screen's own words (title and one explaining line) at the top.
 *
 * Words first: the title and subtitle are plain props, so they are on screen
 * in the first frame and never wait for the API. Only `children` (the data
 * part) loads.
 */
type Props = {
  title: string;
  subtitle?: string;
  /** Shown to the right of the title: one small action at most. */
  action?: ReactNode;
  children?: ReactNode;
  /** A tab screen has the tab bar below it, so it keeps only the top inset. */
  edges?: Edge[];
  /** False for a screen that scrolls its own list (FlashList). */
  scroll?: boolean;
};

export function Screen({
  title,
  subtitle,
  action,
  children,
  edges = ['top'],
  scroll = true,
}: Props) {
  const header = (
    <View className="gap-1 px-5 pb-4 pt-6">
      <View className="flex-row items-start justify-between gap-3">
        <Text
          accessibilityRole="header"
          className="flex-1 text-3xl font-bold text-foreground"
          numberOfLines={2}
        >
          {title}
        </Text>
        {action}
      </View>
      {subtitle ? <Text className="text-base text-muted-foreground">{subtitle}</Text> : null}
    </View>
  );

  return (
    <SafeAreaView edges={edges} className="flex-1 bg-background">
      {scroll ? (
        <ScrollView contentContainerClassName="pb-10" keyboardShouldPersistTaps="handled">
          {header}
          <View className="px-5">{children}</View>
        </ScrollView>
      ) : (
        <>
          {header}
          {children}
        </>
      )}
    </SafeAreaView>
  );
}
