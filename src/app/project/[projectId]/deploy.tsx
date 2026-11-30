import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/core/auth/session';
import { PromptSteps } from '@/core/prompt/PromptSteps';
import { useCopyPrompt } from '@/core/prompt/useCopyPrompt';
import { useColors } from '@/core/ui/colors';
import { useProject } from '@/features/app-detail/hooks';
import { freshCodeLink } from '@/features/app-detail/previews';
import { APP } from '@/features/app-detail/strings';
import {
  consoleChangePrompt,
  consoleDeployPromptFor,
  type ChangeTarget,
  type CodeLink,
} from '@/shared/deployPrompt';
import type { Project } from '@/shared/types';

/**
 * Update, Make a change, and Deploy with your AI: one sheet, one button
 * (after the web panel's DeployPromptDialog). The prompt names this app, so
 * the AI updates it instead of making a second one, and carries a fresh
 * Embarko key so the AI doesn't ask for one.
 *
 * `why`:
 * - "online": a Not online app, put back online.
 * - "update": someone who can edit. With previews on, they choose where the
 *   change goes: straight to live, or a preview first.
 * - "change": someone who can contribute. The change always goes to a preview
 *   that someone who can edit puts live.
 */
export default function DeploySheet() {
  const { projectId, why } = useLocalSearchParams<{ projectId: string; why?: string }>();
  const insets = useSafeAreaInsets();
  const { project } = useProject(projectId);

  if (!project) return <View className="h-24 bg-card" />;
  return (
    <ScrollView
      className="bg-card"
      contentContainerClassName="gap-2 px-5 pt-8"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      <Body project={project} why={why === 'online' || why === 'change' ? why : 'update'} />
    </ScrollView>
  );
}

function Body({ project: p, why }: { project: Project; why: 'online' | 'update' | 'change' }) {
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const previewsOn = p.previewsEnabled !== false;
  // Where the change goes. A contributor's always goes to a preview.
  const [target, setTarget] = useState<ChangeTarget>(why === 'change' ? 'preview' : 'live');
  const changing = why === 'change' || (why === 'update' && previewsOn);
  // A change prompt starts from the latest code: a fresh link on every copy.
  const code = useRef<CodeLink | null>(null);

  const prompt = useCopyPrompt({
    keyLabel: `${changing && target === 'preview' ? 'Preview' : 'Update'} ${p.slug}`,
    prepare: changing
      ? async () => {
          code.current = await freshCodeLink(companyId, p.id);
        }
      : undefined,
    // The slug, not the display name: it is the app's live address.
    build: (token) =>
      changing
        ? consoleChangePrompt({
            appSlug: p.slug,
            target,
            contributor: why === 'change',
            token,
            code: code.current,
          })
        : consoleDeployPromptFor(p.slug, token),
  });

  const title =
    why === 'online'
      ? APP.deployWithAi
      : why === 'change'
        ? `Make a change to ${p.name}`
        : APP.updateTitle(p.name);
  const line =
    why === 'online'
      ? APP.deployLine(p.name)
      : why === 'change'
        ? 'Your AI starts from the latest code and puts your change on a preview, at its own address. Live stays as it is until someone who can edit puts it live.'
        : previewsOn
          ? 'Copy a prompt for your AI. It starts from the latest code.'
          : APP.updateLine(p.name);
  const steps =
    why === 'online'
      ? APP.deploySteps
      : changing && target === 'preview'
        ? (['Copy', 'Paste it into your AI', 'Your preview gets its own address'] as const)
        : APP.updateSteps;

  return (
    <>
      <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
        {title}
      </Text>
      <Text className="mb-2 text-base text-muted-foreground">{line}</Text>

      {why === 'update' && previewsOn ? (
        <View accessibilityRole="radiogroup" className="mb-3 gap-2">
          <Text className="text-sm text-muted-foreground">Where should the change go?</Text>
          {(
            [
              [
                'live',
                'Straight to live',
                'Everyone sees it as soon as your AI finishes. You can put the old version back.',
              ],
              [
                'preview',
                'Try it on a preview first',
                'It gets its own address to check and share. Put it live when it looks right.',
              ],
            ] as const
          ).map(([value, label, hint]) => {
            const on = target === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setTarget(value)}
                className={`flex-row gap-3 border p-3 active:opacity-70 ${
                  on ? 'border-foreground' : 'border-border'
                }`}
              >
                <View className="mt-1 h-5 w-5 items-center justify-center rounded-full border border-control">
                  {on ? <View className="h-2.5 w-2.5 rounded-full bg-foreground" /> : null}
                </View>
                <View className="flex-1">
                  <Text className="text-base font-medium text-foreground">{label}</Text>
                  <Text className="text-sm text-muted-foreground">{hint}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <PromptSteps prompt={prompt} steps={steps} />
      <Text className="mt-2 text-xs" style={{ color: colors.faint }}>
        It contains your Embarko key. Paste it only into your own AI chat.
      </Text>
    </>
  );
}
