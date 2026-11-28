import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/core/ui/Avatar';
import { useColors } from '@/core/ui/colors';
import { Building2 } from '@/core/ui/icons';
import { StatusPill } from '@/core/ui/StatusPill';
import { relativeTime } from '@/shared/format';
import { isDeploying, stateOf } from '@/shared/status';
import type { Project } from '@/shared/types';

import { HOME } from './strings';

/** "2h", "3d": the list's short time. */
function shortTime(iso: string): string {
  return relativeTime(iso).replace(/ ago$/, '');
}

/** A document-like mark: the app's first letter on a small square. */
function LetterTile({ name }: { name: string }) {
  return (
    <View className="h-7 w-7 items-center justify-center bg-elevated">
      <Text className="text-xs font-bold text-muted-foreground">
        {(name.trim().charAt(0) || '·').toUpperCase()}
      </Text>
    </View>
  );
}

/**
 * One app, one row: its name, its state, when it last changed and who added
 * it. Nothing else (hostnsoft CLAUDE.md §1).
 *
 * A Live app is a green dot with no word; every other state says its word.
 */
function AppRowBase({ project: p, onOpen }: { project: Project; onOpen: (id: string) => void }) {
  const colors = useColors();
  const state = stateOf(p);
  const working = isDeploying(p);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${state.label}, updated ${relativeTime(p.updatedAt)}`}
      onPress={() => onOpen(p.id)}
      className="h-14 flex-row items-center gap-3 border-b border-border px-5 active:bg-muted"
    >
      <LetterTile name={p.name} />
      <Text className="flex-1 text-base text-foreground" numberOfLines={1}>
        {p.name}
      </Text>
      {p.isLocked ? (
        <Building2 size={16} color={colors.mutedForeground} accessibilityLabel={HOME.privateApp} />
      ) : null}
      <StatusPill state={state} working={working} showWord={working || state.tone !== 'live'} />
      {p.createdByName ? (
        <Avatar name={p.createdByName} avatarUrl={p.createdByAvatarUrl} size={22} />
      ) : null}
      <Text className="w-8 text-right text-xs text-muted-foreground">{shortTime(p.updatedAt)}</Text>
    </Pressable>
  );
}

export const AppRow = memo(AppRowBase);
