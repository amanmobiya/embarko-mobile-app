import { useQuery } from '@tanstack/react-query';
import { ScrollView, Text, View } from 'react-native';

import { billingApi } from '@/core/api/endpoints';
import { errorMessage, HnsError } from '@/core/api/errors';
import { useActiveWorkspace, useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { keys } from '@/core/query/keys';
import { STALE } from '@/core/query/queryClient';
import { EmptyNote, PageFrame } from '@/features/app-detail/PageFrame';
import { currentPlan, planIncludes } from '@/features/billing/plans';
import { formatDate } from '@/shared/format';

/**
 * Billing: the workspace's plan, to read (build guide, Module 9).
 *
 * The app shows the plan and never sells one. There is no pay button, no
 * upgrade button, no price list and no payment link here or anywhere else in
 * the app, and nothing on this screen opens a browser. The one line that says
 * where plans are managed is plain text, on purpose: it must stay that way.
 *
 * For Owners, Admins and Billing (billing.manage), as on the web.
 */
export default function BillingScreen() {
  const companyId = useSession((s) => s.activeCompanyId);
  const workspace = useActiveWorkspace()?.companyName;
  const { can, settled } = usePermissions();
  const allowed = settled && can('billing.manage');

  const status = useQuery({
    queryKey: keys.billing(companyId ?? 'none'),
    queryFn: () => billingApi.status(companyId as string),
    enabled: !!companyId && allowed,
    staleTime: STALE.slow,
    // Not found means billing was never set up: an answer, not a failure.
    retry: false,
  });

  if (settled && !allowed) {
    return (
      <PageFrame title="Billing">
        <EmptyNote title="You don’t have permission to do that.">
          An Owner, an Admin or someone with the Billing role looks after this workspace’s plan.
        </EmptyNote>
      </PageFrame>
    );
  }

  const notSetUp = status.error instanceof HnsError && status.error.status === 404;
  const { active, pending } = currentPlan(status.data);
  const plan = active?.plan ?? null;
  const includes = plan ? planIncludes(plan) : null;
  const paidUntil = active?.current_billing_period_ending_at ?? null;
  const started = active?.started_at ?? active?.subscription_at ?? active?.created_at ?? null;

  return (
    <PageFrame title="Billing" appName={workspace}>
      <ScrollView contentContainerClassName="gap-6 px-5 pb-12 pt-5">
        {status.isPending && allowed ? (
          <Text className="text-base text-muted-foreground">Loading your plan…</Text>
        ) : status.isError && !notSetUp ? (
          <Text accessibilityRole="alert" className="text-base text-destructive">
            {errorMessage(status.error)}
          </Text>
        ) : !active ? (
          <View className="gap-1 bg-card p-5">
            <Text className="text-base font-semibold text-foreground">No plan yet</Text>
            <Text className="text-base text-muted-foreground">
              This workspace hasn’t set up a plan.
            </Text>
          </View>
        ) : (
          <>
            <View className="gap-1 border border-border bg-card p-5">
              <Text className="text-xs font-semibold uppercase text-faint">Current plan</Text>
              <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
                {plan?.name ?? active.plan_code}
              </Text>
              {includes ? (
                <Text className="text-base text-muted-foreground">{includes.headline}</Text>
              ) : null}
            </View>

            <View className="flex-row flex-wrap gap-y-4">
              <Fact k="Status" v={active.status.charAt(0).toUpperCase() + active.status.slice(1)} />
              <Fact k="Started" v={formatDate(started)} />
              <Fact k="Paid until" v={formatDate(paidUntil)} />
            </View>

            {pending ? (
              <View className="gap-1 border border-info p-4">
                <Text className="text-base font-semibold text-foreground">Scheduled change</Text>
                <Text className="text-base text-foreground">
                  You’ll move to {pending.plan?.name ?? pending.plan_code}
                  {paidUntil
                    ? ` on ${formatDate(paidUntil)}.`
                    : ' at the end of the current billing period.'}{' '}
                  Your current plan stays active until then.
                </Text>
              </View>
            ) : null}

            {includes ? (
              <View className="gap-2">
                <Text className="text-sm font-semibold uppercase text-faint">What it includes</Text>
                {includes.features.map((feature) => (
                  <Text key={feature} className="text-base text-foreground">
                    • {feature}
                  </Text>
                ))}
              </View>
            ) : null}
          </>
        )}

        {/* Plain text. Not a button, not a link: it must never open anything. */}
        <Text className="text-base text-muted-foreground">Manage your plan on the website.</Text>
      </ScrollView>
    </PageFrame>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <View className="w-1/2">
      <Text className="text-sm text-faint">{k}</Text>
      <Text className="text-base text-foreground">{v}</Text>
    </View>
  );
}
