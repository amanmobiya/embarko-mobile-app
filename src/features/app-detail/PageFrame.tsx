import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColors } from '@/core/ui/colors';
import { ChevronLeft } from '@/core/ui/icons';

/**
 * The frame of a page under an app's Details: back, the page's name, and the
 * app it belongs to. Words first: the name is on screen in the first frame.
 */
export function PageFrame({
  title,
  appName,
  children,
}: {
  title: string;
  appName?: string;
  children: ReactNode;
}) {
  const router = useSafeRouter();
  const colors = useColors();
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <View className="min-h-[52px] flex-row items-center gap-1 border-b border-border pl-1 pr-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          className="h-11 w-11 items-center justify-center active:bg-muted"
        >
          <ChevronLeft color={colors.foreground} size={26} />
        </Pressable>
        <View className="flex-1">
          <Text
            accessibilityRole="header"
            className="text-lg font-semibold text-foreground"
            numberOfLines={1}
          >
            {title}
          </Text>
          {appName ? (
            <Text className="text-xs text-muted-foreground" numberOfLines={1}>
              {appName}
            </Text>
          ) : null}
        </View>
      </View>
      {children}
    </SafeAreaView>
  );
}

/** A quiet block for "nothing here", with what would put something here. */
export function EmptyNote({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View className="mx-5 mt-4 gap-1 bg-card p-5">
      <Text className="text-base font-semibold text-foreground">{title}</Text>
      {children ? <Text className="text-base text-muted-foreground">{children}</Text> : null}
    </View>
  );
}

/** One plain line for a failure, in the page's own place. */
export function ErrorLine({ children }: { children: string }) {
  return (
    <Text accessibilityRole="alert" className="px-5 pt-3 text-base text-destructive">
      {children}
    </Text>
  );
}
