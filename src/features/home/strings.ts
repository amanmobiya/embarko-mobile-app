/**
 * Home's words, in one place. The same words as the web panel (hostnsoft
 * CLAUDE.md §1, §2, §10 and app/components/console/DeploySteps.tsx,
 * WorkspaceHome.tsx, FirstAppEmpty.tsx). Change them there first.
 */
export const HOME = {
  titleFallback: 'Your apps',
  loading: 'Loading your apps…',
  find: 'Find',
  nothingMatches: (query: string) => `Nothing matches “${query}”.`,
  attention: (count: number) =>
    count === 1 ? '1 app needs attention' : `${count} apps need attention`,
  showingLast: 'Showing the last list.',
  tryAgain: 'Try again',

  putOnline: 'Put something online',
  putOnlineLine:
    'A page, a report, a deck or a full app. Your AI made it. Let it put it online too.',
  putOnlineSteps: ['Copy', 'Paste into your AI agent', 'It goes live'],

  emptyTitle: 'Everything your team builds with AI will appear here.',
  emptySteps: ['Paste into your AI', 'Ask it to deploy', 'It appears here'],

  noneSharedTitle: 'What your team builds with AI will appear here',
  noneSharedLine: 'When someone in this workspace adds an app, you’ll see it here.',
  billingTitle: 'You look after this workspace’s plan',
  billingLine: 'Apps aren’t part of the Billing role, so none show here.',

  menuSwitch: 'Switch workspace',
  menuInvite: 'Invite members',
  menuBilling: 'Billing',
  menuProfile: 'Your profile',
  menuLogOut: 'Log out',
  privateApp: 'Private',
} as const;
