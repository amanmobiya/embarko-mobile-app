import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Avatar } from '@/core/ui/Avatar';
import { Button } from '@/core/ui/Button';
import { relativeTime } from '@/shared/format';
import { isDeploying, stateOf } from '@/shared/status';
import type { Project } from '@/shared/types';

import { FixWithAi } from './FixWithAi';
import { APP } from './strings';

/**
 * When the app can't be shown here, and underneath while it loads: its name,
 * big, one short line, and only the button that state needs (after the web
 * panel's Cover in AppPeek.tsx).
 *
 * One clear state, one action (hostnsoft CLAUDE.md §7):
 * Not online → Deploy with your AI · Needs attention → Fix with your AI ·
 * Live → nothing here, Open app is in the header.
 */
type Props = {
  project: Project;
  /** The live app failed to load here. */
  failed: boolean;
  mayDeploy: boolean;
  onDeploy: () => void;
};

export function AppCover({ project: p, failed, mayDeploy, onDeploy }: Props) {
  const tone = stateOf(p).tone;
  let line: string | null;
  let action: ReactNode = null;

  if (isDeploying(p)) {
    line = APP.deploying;
  } else if (tone === 'attention') {
    line = null;
    action = <FixWithAi project={p} mayFix={mayDeploy} />;
  } else if (tone === 'offline') {
    line = APP.notOnline;
    if (mayDeploy) action = <Button onPress={onDeploy}>{APP.deployWithAi}</Button>;
  } else if (p.isLocked) {
    line = APP.private;
  } else if (failed) {
    line = APP.cantShow;
  } else {
    line = APP.opening;
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="flex-grow items-center justify-center gap-4 p-8"
    >
      <Text
        className="text-center text-4xl font-extrabold text-foreground"
        numberOfLines={3}
        accessibilityRole="header"
      >
        {p.name}
      </Text>
      {line ? <Text className="text-center text-base text-muted-foreground">{line}</Text> : null}
      {action}
      <View className="flex-row items-center gap-1.5">
        {p.createdByName ? (
          <Avatar name={p.createdByName} avatarUrl={p.createdByAvatarUrl} size={18} />
        ) : null}
        <Text className="text-sm text-muted-foreground">
          {p.createdByName ? `${p.createdByName} · ` : ''}
          {relativeTime(p.updatedAt)}
        </Text>
      </View>
    </ScrollView>
  );
}
