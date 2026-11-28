import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PromptSteps } from '@/core/prompt/PromptSteps';
import { useCopyPrompt } from '@/core/prompt/useCopyPrompt';
import { useProject } from '@/features/app-detail/hooks';
import { APP } from '@/features/app-detail/strings';
import { consoleDeployPromptFor } from '@/shared/deployPrompt';
import type { Project } from '@/shared/types';

/**
 * Update, and Deploy with your AI: one sheet, one button. The prompt names
 * this app, so the AI updates it instead of making a second one, and carries
 * a fresh Embarko key so the AI doesn't ask for one (after the web panel's
 * DeployPromptDialog).
 *
 * `why` is "update" for a Live app and "online" for one that is Not online.
 */
export default function DeploySheet() {
  const { projectId, why } = useLocalSearchParams<{ projectId: string; why?: string }>();
  const insets = useSafeAreaInsets();
  const { project } = useProject(projectId);

  if (!project) return <View className="h-24 bg-card" />;
  return (
    <View className="gap-2 bg-card px-5 pt-8" style={{ paddingBottom: insets.bottom + 24 }}>
      <Body project={project} online={why === 'online'} />
    </View>
  );
}

function Body({ project: p, online }: { project: Project; online: boolean }) {
  const prompt = useCopyPrompt({
    keyLabel: APP.keyLabel(p.slug),
    // The slug, not the display name: it is the app's live address.
    build: (token) => consoleDeployPromptFor(p.slug, token),
  });
  return (
    <>
      <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
        {online ? APP.deployWithAi : APP.updateTitle(p.name)}
      </Text>
      <Text className="mb-4 text-base text-muted-foreground">
        {online ? APP.deployLine(p.name) : APP.updateLine(p.name)}
      </Text>
      <PromptSteps prompt={prompt} steps={online ? APP.deploySteps : APP.updateSteps} />
    </>
  );
}
