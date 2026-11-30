/**
 * What each plan includes, in the product's words. Ported from the web
 * panel's app/lib/plans.ts (commit 74cb371), without its buy buttons: the app
 * shows a plan and never sells one.
 */
import type { BillingPlan, BillingStatus, BillingSubscription } from '@/shared/types';

/** "free" | "creator" | "team": the tier a plan belongs to, whatever its billing period. */
export function planFamily(plan: Pick<BillingPlan, 'code' | 'name'>): string | null {
  const key = `${plan.code} ${plan.name}`.toLowerCase();
  if (key.includes('free')) return 'free';
  if (key.includes('creator')) return 'creator';
  if (key.includes('team') || key.includes('pro')) return 'team';
  return null;
}

export const PLAN_INCLUDES: Record<string, { headline: string; features: string[] }> = {
  free: {
    headline: 'Put your first things online.',
    features: [
      'Pages, reports, decks and sites, as many as you like',
      '1 app that saves data',
      'Invite your whole team',
      'Public, or only your team',
      '500 MB of files',
      'Small Embarko badge',
    ],
  },
  creator: {
    headline: 'For one person who keeps making things.',
    features: [
      'Everything in Free',
      '5 apps that save data',
      'Your own domain',
      'No Embarko badge',
      '10 GB of files',
    ],
  },
  team: {
    headline: 'Everything your team makes, in one place.',
    features: [
      'Everything in Creator',
      '20 apps that save data',
      'One price for the whole team',
      '50 GB of files',
      'Priority support',
    ],
  },
};

/** What a plan includes, or null for a plan outside the three known tiers. */
export function planIncludes(plan: Pick<BillingPlan, 'code' | 'name'>) {
  const family = planFamily(plan);
  return family ? (PLAN_INCLUDES[family] ?? null) : null;
}

/**
 * The plan in force, and a scheduled change if there is one. "active" is the
 * plan today; a "pending" one beside it is a change that takes effect at the
 * end of the current period.
 */
export function currentPlan(status: BillingStatus | undefined): {
  active: BillingSubscription | null;
  pending: BillingSubscription | null;
} {
  const subs = status?.subscriptions ?? [];
  return {
    active: subs.find((s) => s.status === 'active') ?? null,
    pending: subs.find((s) => s.status === 'pending') ?? null,
  };
}
