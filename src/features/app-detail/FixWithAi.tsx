import { Text, View } from 'react-native';

import { useCopyPrompt } from '@/core/prompt/useCopyPrompt';
import { PromptButton } from '@/core/ui/PromptButton';
import { consoleFixAppPrompt } from '@/shared/deployPrompt';
import type { Project } from '@/shared/types';

import { useAppProblem } from './hooks';
import { promptProblem } from './problem';
import { APP } from './strings';

/**
 * What is wrong, said on the app itself, with the one way to fix it: Fix with
 * your AI (hostnsoft CLAUDE.md §7 and §8, AppProblem.tsx). No "see what
 * happened" step in between.
 *
 * The prompt carries the API calls the AI uses to see the real state for
 * itself. None of them is ever on screen.
 */
export function FixWithAi({ project, mayFix }: { project: Project; mayFix: boolean }) {
  const problem = useAppProblem(project, true);
  const prompt = useCopyPrompt({
    event: { name: 'fix_with_ai_clicked', props: { kind: problem.kind, where: 'app' } },
    build: () =>
      consoleFixAppPrompt({
        appName: project.slug,
        kind: problem.kind,
        problem: promptProblem(problem.line),
        error: problem.detail,
        schedule: problem.schedule,
      }),
  });

  return (
    <View className="items-center gap-4">
      <View className="items-center gap-1.5">
        <Text className="text-center text-base font-medium text-destructive">{problem.line}</Text>
        {problem.detail ? (
          <Text className="text-center text-sm text-muted-foreground" numberOfLines={3}>
            {problem.detail}
          </Text>
        ) : null}
      </View>
      {problem.fixable ? (
        mayFix ? (
          <>
            <PromptButton
              phase={prompt.phase}
              label={APP.fixWithAi}
              copiedLabel={APP.pasteInAi}
              onPress={() => void prompt.copy()}
            />
            {prompt.failed ? (
              <Text accessibilityRole="alert" className="text-sm text-destructive">
                Couldn’t copy the prompt. Try again.
              </Text>
            ) : null}
          </>
        ) : (
          <Text className="text-center text-sm text-muted-foreground">{APP.someoneCanFix}</Text>
        )
      ) : null}
    </View>
  );
}
