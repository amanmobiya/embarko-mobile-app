/**
 * The app screen's words, in one place. The same words as the web panel
 * (hostnsoft app/components/console/AppPeek.tsx, AppScreen.tsx,
 * AppProblem.tsx, DeploySteps.tsx). Change them there first.
 */
export const APP = {
  backHome: 'Home',
  openApp: 'Open app',
  more: (name: string) => `More for ${name}`,
  reload: (name: string) => `Reload ${name}`,
  copyAddress: 'Copy address',
  addressCopied: 'Address copied',
  addressNotCopied: 'Couldn’t copy the address',
  updateWithAi: 'Update with your AI',

  // The cover: one short line per state.
  deploying: 'Putting it online…',
  notOnline: 'Not online.',
  private: 'Private. Open it to sign in.',
  cantShow: 'Can’t be shown here. Open it instead.',
  opening: 'Opening…',
  deployWithAi: 'Deploy with your AI',

  // Needs attention, on the app itself.
  fixWithAi: 'Fix with your AI',
  pasteInAi: 'Paste in your AI',
  someoneCanFix: 'Someone who can edit it can fix it with their AI.',

  // The Update and Deploy sheets.
  updateTitle: (name: string) => `Update ${name}`,
  updateLine: (name: string) => `Your AI ships the new version to ${name}, on the same address.`,
  deployLine: (name: string) => `Your AI puts ${name} online again, on the same address.`,
  updateSteps: ['Copy', 'Paste it into your AI', 'The new version goes live'],
  deploySteps: ['Copy', 'Paste it into your AI', 'It goes live'],
  /** The name the Embarko key gets in Settings → Developer. */
  keyLabel: (slug: string) => `Update ${slug}`,

  // Who can open it.
  publicLong: 'Anyone with the link',
  privateWord: 'Private',

  notFound: 'This app isn’t here any more.',

  // The four tabs (hostnsoft AppScreen.tsx).
  tabs: { app: 'App', members: 'Members', activity: 'Activity', details: 'Details' },

  // Activity: one line per update, newest first.
  activityLoading: 'Loading what happened…',
  activityEmpty: 'Nothing yet. It appears here once it is deployed.',
  deployed: 'Deployed',
  updated: 'Updated',
  byEmbarko: 'by Embarko',
  fromPanel: 'from the panel',
  byAnAi: 'by an AI',
  puttingOnline: 'Putting it online…',
  didntGoLive: 'Didn’t go live',
  liveNow: 'Live now',

  // Details: everything technical, prompts first.
  canOnlyUse: 'You can open and use this app.',
  canOnlyUseLine:
    'To change it, ask the person who added it, or a workspace Owner or Admin, for Can edit.',
  canSeeOnly: 'You can see how it is set up. Changing it needs Can edit.',
  copyPrompt: 'Copy prompt',

  // Members: who can open it.
  whoCanOpen: 'Who can open it?',
  public: 'Public',
  publicHint: 'Anyone on the internet with the link.',
  privateHint: (workspace: string) => `Only people who sign in to ${workspace}.`,
  everyoneAt: (workspace: string) => `Everyone at ${workspace}`,
  onlyPicked: 'Only members I pick',
  membersLoading: 'Loading who can open it…',
  whoCanChange: 'Who can change it',
  whoCanOpenList: 'Who can open it',
  you: 'You',
} as const;
