import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/core/ui/colors';
import { ChevronDown, Info } from '@/core/ui/icons';
import { relativeTime } from '@/shared/format';

import type { PreviewRow } from './previews';

/**
 * Over a preview: that it is not the live app, whose change it is, and what
 * changed (after the web panel's PreviewNote). One line at rest, so the
 * preview keeps the height; tap it for the rest.
 */
export function PreviewNote({ row }: { row: PreviewRow }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const other = row.whoName && row.whoName !== 'You' ? row.whoName : null;
  const by = other ? `${other}’s change` : row.mine ? 'Your change' : 'A change';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((o) => !o)}
      className="gap-1.5 border-b border-info bg-card px-4 py-2.5"
    >
      <View className="flex-row items-center gap-2">
        <Info size={16} color={colors.foreground} />
        <Text
          className="flex-1 text-sm font-medium text-foreground"
          numberOfLines={open ? undefined : 1}
        >
          This is a preview, not the live app. {by}.
        </Text>
        <ChevronDown size={16} color={colors.mutedForeground} />
      </View>
      {open ? (
        <View className="gap-2 pl-6">
          <Text className="text-sm text-foreground">
            It is at its own address. Live is unchanged until someone who can edit puts it live.
          </Text>
          {row.note ? (
            <View>
              <Text className="text-sm font-medium text-foreground">
                What changed{' '}
                <Text className="font-normal text-muted-foreground">
                  (in {row.mine ? 'your' : other ? `${other}’s` : 'their'} words)
                </Text>
              </Text>
              <Text className="text-sm text-foreground">{row.note.text}</Text>
            </View>
          ) : row.status === 'live' ? (
            <Text className="text-sm text-muted-foreground">No note on what changed.</Text>
          ) : null}
          {row.summary ? (
            <View>
              <Text className="text-sm font-medium text-foreground">
                An AI’s reading of the code{' '}
                <Text className="font-normal text-muted-foreground">
                  (look before you put it live)
                </Text>
              </Text>
              {row.summary.points.map((t, i) => (
                <Text key={i} className="text-sm text-foreground">
                  • {t}
                </Text>
              ))}
            </View>
          ) : null}
          {row.review?.status === 'ready' ? (
            <Text className="text-sm font-medium text-foreground">
              {row.mine ? 'You asked' : `${other ?? 'Someone'} asked`} for a look
              {row.review.requestedAt ? ` ${relativeTime(row.review.requestedAt)}` : ''}. It is
              waiting for someone who can edit.
            </Text>
          ) : null}
          {row.review?.status === 'not_yet' ? (
            <Text className="text-sm font-medium text-foreground">
              Not yet{row.review.decidedAt ? ` (${relativeTime(row.review.decidedAt)})` : ''}.
              Change it, then ask again.
            </Text>
          ) : null}
          <Text className="text-sm text-muted-foreground">
            Only changes to how the app works go live. Anything typed into this preview stays here.
            Signing in with Google or GitHub, and services that call the app back, may not work at
            this address.
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Where a preview's own cover stands, while it loads or when it can't be shown. */
export function previewCoverLine(row: PreviewRow, failed: boolean): string {
  if (row.status === 'deploying') return 'Your AI is updating this preview…';
  if (row.status === 'failed') {
    return 'Its first version didn’t work. Ask the AI that made it to look at what it said, and deploy it again.';
  }
  if (failed) return 'Can’t be shown here. Open it instead.';
  return 'Opening the preview… A preview that has been asleep takes a moment.';
}
