import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';

import { capture } from '@/core/analytics/posthog';
import { tokensApi } from '@/core/api/endpoints';
import { HnsError } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { keys } from '@/core/query/keys';
import { queryClient } from '@/core/query/queryClient';

export type CopyPhase = 'idle' | 'working' | 'copied';

/** How long the copied state shows before the button reads as usual again (the web's 1.8s). */
const RESET_MS = 1_800;

export const COPIED_WITHOUT_KEY = 'Copied without an Embarko key, so your AI may ask you for one.';

type Options = {
  /**
   * Make an Embarko key and put it inside the prompt, in the same tap, so the
   * member never sees or handles a key. The label names the key in Settings →
   * Developer. Leave out for a prompt that carries no key.
   */
  keyLabel?: string;
  /**
   * The event to count when the copy lands, by the web panel's names:
   * "prompt_copied" unless another is given ("fix_with_ai_clicked"…).
   */
  event?: { name: string; props?: Record<string, string | number | boolean | null> };
  /** Work to do before the text is built, after the key (a fresh code link). */
  prepare?: () => Promise<void>;
  /** The prompt's text, with the key when there is one. */
  build: (token: string | null) => string;
  onCopied?: () => void;
};

/**
 * Puts a prompt for the member's AI on the clipboard. Every "copy a prompt"
 * button in the app goes through this, so the behaviour is written once.
 * After the web panel's DeploySteps.copyWithKey and CopyPromptButton.
 *
 * With no key (the API refused or could not be reached) the prompt is still
 * copied: the AI asks for one or uses one it saved. `note` says so.
 */
export function useCopyPrompt({ keyLabel, event, prepare, build, onCopied }: Options) {
  const companyId = useSession((s) => s.activeCompanyId);
  const [phase, setPhase] = useState<CopyPhase>('idle');
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // The key from an earlier tap on this screen, so a second tap copies at once.
  const key = useRef<string | null>(null);
  const reset = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (reset.current) clearTimeout(reset.current);
    },
    [],
  );

  async function copy() {
    if (phase === 'working') return;
    setPhase('working');
    setNote(null);
    setFailed(false);

    let token = key.current;
    if (keyLabel && !token && companyId) {
      try {
        // At least a moment on "Working…", so the button reads, not flickers.
        const [created] = await Promise.all([
          // "user": this key is pasted into the person's own AI agent.
          tokensApi.create(companyId, keyLabel, 'user'),
          new Promise((r) => setTimeout(r, 500)),
        ]);
        token = created.token;
        key.current = token;
        void queryClient.invalidateQueries({ queryKey: keys.tokens(companyId) });
      } catch (e) {
        setNote(e instanceof HnsError && e.status === 403 ? e.message : COPIED_WITHOUT_KEY);
      }
    }

    if (prepare) await prepare().catch(() => {});

    try {
      await Clipboard.setStringAsync(build(token));
    } catch {
      setFailed(true);
      setPhase('idle');
      return;
    }

    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    capture(event?.name ?? 'prompt_copied', event?.props);
    onCopied?.();
    setPhase('copied');
    if (reset.current) clearTimeout(reset.current);
    reset.current = setTimeout(() => setPhase('idle'), RESET_MS);
  }

  return { phase, note, failed, copy };
}
