import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSession } from '@/core/auth/session';
import { Button } from '@/core/ui/Button';

/**
 * Shown only when there is a session but nobody remembered to open on: the
 * first launch after a sign-in on another build, or after the app's storage
 * was cleared. A returning member never sees it.
 */
export default function StartingScreen() {
  const status = useSession((s) => s.status);
  const refresh = useSession((s) => s.refresh);
  const signOut = useSession((s) => s.signOut);

  if (status === 'unreachable') {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <View className="flex-1 justify-center gap-3 px-6">
          <Text className="text-2xl font-bold text-foreground">Can’t reach Embarko right now</Text>
          <Text className="text-base text-muted-foreground">
            Check your connection, then try again.
          </Text>
          <Button className="mt-4" onPress={() => void refresh()}>
            Try again
          </Button>
          <Button variant="ghost" onPress={() => void signOut()}>
            Log out
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1 items-center justify-center gap-3 px-6">
        <ActivityIndicator />
        <Text className="text-base text-muted-foreground">Loading your workspace…</Text>
      </View>
    </SafeAreaView>
  );
}
