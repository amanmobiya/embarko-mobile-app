import { Text, View } from 'react-native';

/** A quiet block for something the member should know, with no action attached. */
export function Notice({ title, detail }: { title: string; detail: string }) {
  return (
    <View accessibilityRole="alert" className="gap-0.5 border border-warning bg-card px-4 py-3">
      <Text className="text-base font-semibold text-foreground">{title}</Text>
      <Text className="text-sm text-muted-foreground">{detail}</Text>
    </View>
  );
}
