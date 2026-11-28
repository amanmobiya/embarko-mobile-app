import { PromptSteps } from '@/core/prompt/PromptSteps';
import { useCopyPrompt } from '@/core/prompt/useCopyPrompt';
import { CONSOLE_DEPLOY_PROMPT, consoleDeployPromptWithToken } from '@/shared/deployPrompt';

import { useDeployWatch } from './deployWatch';
import { HOME } from './strings';

/**
 * The whole way in: Copy Embarko prompt and three steps. Used by the Put
 * something online sheet and by Home when the workspace has nothing yet.
 * After the copy, Home re-reads gently until the new app arrives.
 */
export function PutOnline({ steps, appCount }: { steps: readonly string[]; appCount: number }) {
  const startWatch = useDeployWatch((s) => s.start);
  const prompt = useCopyPrompt({
    keyLabel: HOME.putOnline,
    build: (token) => (token ? consoleDeployPromptWithToken(token) : CONSOLE_DEPLOY_PROMPT),
    onCopied: () => startWatch(appCount),
  });
  return <PromptSteps prompt={prompt} steps={steps} />;
}
