import { create } from 'zustand';

/**
 * After someone copies the Embarko prompt, their AI is about to put something
 * online, and Home should show it by itself. This remembers that a copy just
 * happened and how many apps there were, so the apps list re-reads gently
 * until the new one arrives (or ten minutes pass; see useProjects).
 */
interface DeployWatch {
  /** How many apps there were when the prompt was copied; null when not watching. */
  countAtCopy: number | null;
  start: (count: number) => void;
  stop: () => void;
}

export const useDeployWatch = create<DeployWatch>((set) => ({
  countAtCopy: null,
  start: (count) => set({ countAtCopy: count }),
  stop: () => set({ countAtCopy: null }),
}));
