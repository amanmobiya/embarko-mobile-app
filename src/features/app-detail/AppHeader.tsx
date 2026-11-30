import { Pressable, Text, View } from 'react-native';

import { useActiveWorkspace } from '@/core/auth/session';
import { useColors } from '@/core/ui/colors';
import { Building2, ChevronLeft, Ellipsis, ExternalLink, Globe, Users } from '@/core/ui/icons';
import { StatusPill } from '@/core/ui/StatusPill';
import { relativeTime } from '@/shared/format';
import { isDeploying, openStyle, stateOf } from '@/shared/status';
import type { Project } from '@/shared/types';

import { whoCanOpen } from './access';
import { useAppAccessList } from './hooks';
import { APP } from './strings';

const MARK = { public: Globe, workspace: Building2, people: Users } as const;

/**
 * The app's header, the same in every state (after the web panel's AppHeader):
 * its name and state, one way to open it, and ⋯ for the rest. Under it, one
 * quiet line: who can open it, who added it, and when it last changed.
 *
 * Open app is filled only when the app is Live, outline when it needs
 * attention but still serves, and absent when it is not online: never an open
 * button beside a state that says it isn't up.
 */
type Props = {
  project: Project;
  /** A preview is showing on the App tab: the button opens it, not live. */
  preview?: { name: string; strong: boolean } | null;
  onBack: () => void;
  onOpen: () => void;
  onMore: () => void;
};

export function AppHeader({ project: p, preview, onBack, onOpen, onMore }: Props) {
  const colors = useColors();
  const workspace = useActiveWorkspace()?.companyName || 'your workspace';
  const access = useAppAccessList(p);
  const who = whoCanOpen(p, access.data ?? null, workspace);
  const Mark = MARK[who.mark];
  const state = stateOf(p);
  const working = isDeploying(p);
  const open = preview ? (preview.strong ? 'primary' : 'outline') : openStyle(p);
  const firstName = p.createdByName?.split(' ')[0];

  return (
    <View className="border-b border-border bg-background">
      <View className="min-h-[52px] flex-row items-center gap-1 pl-1 pr-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={APP.backHome}
          hitSlop={8}
          onPress={onBack}
          className="h-11 w-11 items-center justify-center active:bg-muted"
        >
          <ChevronLeft color={colors.foreground} size={26} />
        </Pressable>

        <View className="flex-1 flex-row items-center gap-2">
          <Text
            accessibilityRole="header"
            className="shrink text-lg font-semibold text-foreground"
            numberOfLines={1}
          >
            {p.name}
          </Text>
          <StatusPill state={state} working={working} showWord={working || state.tone !== 'live'} />
        </View>

        {open ? (
          <Pressable
            accessibilityRole="link"
            onPress={onOpen}
            className={`h-10 flex-row items-center gap-1.5 px-3 active:opacity-80 ${
              open === 'primary' ? 'bg-primary' : 'border border-control'
            }`}
          >
            <Text
              className={`text-sm font-semibold ${
                open === 'primary' ? 'text-primary-foreground' : 'text-foreground'
              }`}
            >
              {preview ? 'Open preview' : APP.openApp}
            </Text>
            <ExternalLink
              size={14}
              color={open === 'primary' ? colors.primaryForeground : colors.foreground}
            />
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={APP.more(p.name)}
          hitSlop={4}
          onPress={onMore}
          className="h-11 w-11 items-center justify-center active:bg-muted"
        >
          <Ellipsis color={colors.foreground} size={22} />
        </Pressable>
      </View>

      <View
        accessible
        accessibilityLabel={`Who can open it: ${who.long}. ${
          p.createdByName ? `Added by ${p.createdByName}. ` : ''
        }Updated ${relativeTime(p.updatedAt)}.`}
        className="flex-row items-center gap-1.5 px-4 pb-2"
      >
        <Mark size={13} color={colors.mutedForeground} />
        <Text className="shrink text-xs text-muted-foreground" numberOfLines={1}>
          {who.word}
          {firstName ? ` · ${firstName}` : ''}
          {` · ${relativeTime(p.updatedAt)}`}
        </Text>
      </View>
    </View>
  );
}
