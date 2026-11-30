import { useNetInfo } from '@react-native-community/netinfo';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * One quiet line while the phone has no connection. What was already loaded
 * stays readable; a change tried now fails at once and says so (build guide,
 * section 10).
 */
export function OfflineBanner() {
  const net = useNetInfo();
  const insets = useSafeAreaInsets();
  // Unknown (null) is not offline: say it only when the phone is sure.
  if (net.isConnected !== false) return null;
  return (
    <View
      accessibilityRole="alert"
      className="bg-foreground px-4 pb-2"
      style={{ paddingTop: insets.top + 6 }}
    >
      <Text className="text-center text-sm font-medium text-background">
        You’re offline. Showing what was loaded last.
      </Text>
    </View>
  );
}
