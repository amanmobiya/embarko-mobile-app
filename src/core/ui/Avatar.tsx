import { Image } from 'expo-image';
import { Text, View } from 'react-native';

/**
 * A member's face: their photo, or their initials on a quiet square when
 * there is none. After the web panel's MemberAvatar.
 *
 * The photo is cached in memory and on disk, at a fixed size, so a list of
 * faces never refetches or resizes while scrolling.
 */
function initials(name: string | null, email: string | null): string {
  const source = (name ?? '').trim() || (email ?? '').trim();
  if (!source) return '·';
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  const first = parts[0]?.charAt(0) ?? '';
  const second = parts.length > 1 ? (parts[1]?.charAt(0) ?? '') : '';
  return (first + second).toUpperCase() || '·';
}

type Props = {
  name: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  /** The side of the square, in points. */
  size?: number;
};

export function Avatar({ name, email = null, avatarUrl, size = 24 }: Props) {
  const label = name ?? email ?? 'Member';
  if (avatarUrl) {
    return (
      <Image
        source={{ uri: avatarUrl }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        cachePolicy="memory-disk"
        recyclingKey={avatarUrl}
        contentFit="cover"
        accessibilityLabel={label}
      />
    );
  }
  return (
    <View
      accessibilityLabel={label}
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="items-center justify-center bg-elevated-2"
    >
      <Text style={{ fontSize: Math.round(size * 0.42) }} className="font-semibold text-foreground">
        {initials(name, email)}
      </Text>
    </View>
  );
}
