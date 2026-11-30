import { untilTime } from '@/shared/format';
import type { CompanyDetail, DeployLimit } from '@/shared/types';

/**
 * What to say once a limit is reached (after the web panel's
 * DeployLimitBanner). The app says the fact and when it clears. It never
 * offers to upgrade: nothing in the app sells a plan.
 */
export function deployLimitLine(
  limit: DeployLimit | undefined,
  name: string,
  scope: 'app' | 'workspace',
): { title: string; detail: string } | null {
  if (!limit?.reached) return null;
  const back = limit.resetsAt ? ` Deploys work again ${untilTime(limit.resetsAt)}.` : '';
  return {
    title:
      scope === 'app'
        ? `${name} has used today’s deploys`
        : `${name} has used today’s deploys across all its apps`,
    detail: `(${limit.used} of ${limit.limit}).${back}`,
  };
}

/** The workspace's apps that run code are all taken. */
export function appLimitLine(
  limit: CompanyDetail['appLimit'],
): { title: string; detail: string } | null {
  if (!limit?.reached) return null;
  return {
    title: `${limit.used} of ${limit.limit} apps in use.`,
    detail:
      'Your apps keep working. Sites that are only files don’t count. To add another, move one you no longer need to the Trash.',
  };
}
