import { useMutation, useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { toast } from 'sonner-native';

import { referralsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { keys } from '@/core/query/keys';
import { queryClient, STALE } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { Gift } from '@/core/ui/icons';
import { EmptyNote, PageFrame } from '@/features/app-detail/PageFrame';
import {
  EMPTY_PAYOUT,
  payoutErrors,
  payoutLine,
  toPayoutInput,
  type PayoutErrors,
  type PayoutForm,
} from '@/features/refer/payout';
import { formatDate, formatMoney } from '@/shared/format';
import { SITE } from '@/shared/site';
import type { MaskedPayoutMethod, MyReferral, ReferredStatus } from '@/shared/types';

/** Amounts come in whole units (the web's admin formats them the same way). */
const money = (amount: number, currency: string) =>
  formatMoney(Math.round(amount * 100), currency || 'USD');

const STATUS: Record<ReferredStatus, string> = {
  signed_up: 'Signed up',
  paying: 'Paying',
  ended: 'Ended',
};

/**
 * Refer & earn: your own link, who came through it, and what you earned
 * (after the web panel's refer page). The web embeds a partner's widget for
 * the numbers; its token is made on the website's server, so the app shows
 * the same numbers from the API instead.
 */
export default function ReferScreen() {
  const colors = useColors();
  const key = keys.referral();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: key,
    queryFn: () => referralsApi.me(),
    staleTime: STALE.list,
  });
  const join = useMutation({
    mutationFn: () => referralsApi.join(),
    onSuccess: (next) => queryClient.setQueryData(key, next),
  });

  const promise =
    data?.percent != null
      ? `Earn ${data.percent}% of what they pay, for ${data.windowMonths} months.`
      : 'Share Embarko and earn from what the people you bring in pay.';
  const terms = () => void WebBrowser.openBrowserAsync(`${SITE}/referral-terms`).catch(() => {});

  return (
    <PageFrame title="Refer & earn">
      <ScrollView
        contentContainerClassName="gap-6 px-5 pb-12 pt-4"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Text className="text-base text-muted-foreground">{promise}</Text>

        {isPending ? (
          <Text className="text-base text-muted-foreground">Loading Refer & earn…</Text>
        ) : error ? (
          <View className="gap-3">
            <Text accessibilityRole="alert" className="text-base text-destructive">
              {errorMessage(error)}
            </Text>
            <Button variant="outline" className="self-start" onPress={() => void refetch()}>
              Try again
            </Button>
          </View>
        ) : null}

        {data && !data.available ? (
          <View className="-mx-5">
            <EmptyNote title="Refer & earn isn’t open yet">
              You’ll be able to get your own link here soon.
            </EmptyNote>
          </View>
        ) : null}

        {data && data.available && !data.joined ? (
          data.open ? (
            <View className="items-center gap-4 bg-card px-5 py-8">
              <Gift size={32} color={colors.mutedForeground} />
              <Text accessibilityRole="header" className="text-xl font-bold text-foreground">
                Get your link
              </Text>
              <Text className="text-center text-base text-muted-foreground">
                One tap gives you a link to share. When someone signs up through it and pays for a
                plan, part of every payment is yours.
              </Text>
              <Button busy={join.isPending} onPress={() => join.mutate()}>
                {join.isPending ? 'Making your link…' : 'Get my link'}
              </Button>
              {join.isError ? (
                <Text accessibilityRole="alert" className="text-sm text-destructive">
                  {errorMessage(join.error)}
                </Text>
              ) : null}
              <View className="gap-1 self-stretch">
                {['Share your link', 'They sign up and pay', 'You earn'].map((step, i) => (
                  <Text key={step} className="text-base text-foreground">
                    <Text className="font-semibold text-faint">{i + 1}. </Text>
                    {step}
                  </Text>
                ))}
              </View>
              <Quiet label="Program terms" onPress={terms} />
            </View>
          ) : (
            <View className="-mx-5">
              <EmptyNote title="Refer & earn is paused">
                New links aren’t being made right now. Check back soon.
              </EmptyNote>
            </View>
          )
        ) : null}

        {data && data.available && data.joined ? (
          <>
            {!data.open ? (
              <Text className="text-base text-warning">
                The program is paused. Your link still counts people who already signed up.
              </Text>
            ) : null}
            <Joined data={data} />
            <PayoutDetails
              current={data.payoutMethod}
              onSaved={(payoutMethod) => queryClient.setQueryData(key, { ...data, payoutMethod })}
            />
            <Text className="text-sm text-muted-foreground">
              Someone who opens your link and signs up within 30 days counts as yours.
            </Text>
            <Quiet label="Program terms" onPress={terms} />
          </>
        ) : null}
      </ScrollView>
    </PageFrame>
  );
}

/** Your link, the numbers, the people, and what was earned and paid. As the API sends them. */
function Joined({ data }: { data: MyReferral }) {
  const link = data.link;
  return (
    <>
      {link ? (
        <View className="gap-3">
          <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
            Your link
          </Text>
          <Text className="border border-border bg-card p-3 text-sm text-foreground" selectable>
            {link}
          </Text>
          <View className="flex-row gap-2">
            <Button onPress={() => void Share.share({ message: link }).catch(() => {})}>
              Share link
            </Button>
            <Button
              variant="outline"
              onPress={() =>
                Clipboard.setStringAsync(link).then(
                  () => toast.success('Link copied'),
                  () => toast.error('Couldn’t copy'),
                )
              }
            >
              Copy
            </Button>
          </View>
        </View>
      ) : null}

      {data.partial ? (
        <Text className="text-sm text-muted-foreground">
          Some live numbers couldn’t be read. What is shown is still right.
        </Text>
      ) : null}

      <View className="flex-row flex-wrap gap-y-4">
        {data.counts.clicks != null ? (
          <Fact k="Opened your link" v={data.counts.clicks.toLocaleString()} />
        ) : null}
        <Fact k="Signed up" v={data.counts.signedUp.toLocaleString()} />
        <Fact k="Paying" v={data.counts.paying.toLocaleString()} />
        {data.money ? (
          <>
            <Fact k="Earned" v={money(data.money.earned, data.money.currency)} />
            <Fact k="Waiting to be paid" v={money(data.money.waiting, data.money.currency)} />
            <Fact k="Paid out" v={money(data.money.paidOut, data.money.currency)} />
          </>
        ) : null}
      </View>

      {data.people.length > 0 ? (
        <List title="People you brought in">
          {data.people.map((p, i) => (
            <Line
              key={`${p.label}-${p.joinedAt}`}
              first={i === 0}
              left={p.label}
              sub={`Joined ${formatDate(p.joinedAt)}`}
              right={STATUS[p.status] ?? p.status}
            />
          ))}
        </List>
      ) : null}

      {data.earnings.length > 0 ? (
        <List title="Earnings">
          {data.earnings.map((e, i) => (
            <Line
              key={`${e.date}-${i}`}
              first={i === 0}
              left={e.product ?? 'A payment'}
              sub={e.date ? formatDate(e.date) : ''}
              right={money(e.commission, e.currency)}
            />
          ))}
        </List>
      ) : null}

      {data.payouts.length > 0 ? (
        <List title="Payouts">
          {data.payouts.map((p, i) => (
            <Line
              key={`${p.date}-${i}`}
              first={i === 0}
              left={money(p.amount, p.currency)}
              sub={p.date ? formatDate(p.date) : ''}
              right={p.status}
            />
          ))}
        </List>
      ) : null}
    </>
  );
}

function PayoutDetails({
  current,
  onSaved,
}: {
  current: MaskedPayoutMethod | null;
  onSaved: (next: MaskedPayoutMethod | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<PayoutForm>(EMPTY_PAYOUT);
  // What is wrong is said once Save has been tried, then kept in step as they type.
  const [tried, setTried] = useState(false);
  const errors: PayoutErrors = tried ? payoutErrors(form) : {};
  const method = form.method;
  const set = (name: keyof PayoutForm) => (value: string) =>
    setForm((f) => ({ ...f, [name]: value }));

  const save = useMutation({
    mutationFn: () => referralsApi.setPayoutMethod(toPayoutInput(form)),
    onSuccess: ({ payoutMethod }) => {
      onSaved(payoutMethod);
      setEditing(false);
      setTried(false);
      // The account number is not kept on the phone once it is sent.
      setForm(EMPTY_PAYOUT);
      toast.success('Payout details saved');
    },
  });

  function submit() {
    setTried(true);
    if (Object.keys(payoutErrors(form)).length === 0) save.mutate();
  }

  return (
    <View className="gap-3 border border-border bg-card p-4">
      <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
        How you get paid
      </Text>
      <Text className="text-base text-muted-foreground">{payoutLine(current)}</Text>

      {!editing ? (
        <Button variant="outline" className="self-start" onPress={() => setEditing(true)}>
          {current ? 'Change' : 'Add payout details'}
        </Button>
      ) : (
        <>
          <View accessibilityRole="radiogroup" className="flex-row gap-2">
            {(['bank', 'paypal'] as const).map((m) => {
              const on = method === m;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => setForm((f) => ({ ...f, method: m }))}
                  className={`min-h-[44px] flex-1 items-center justify-center border active:opacity-70 ${
                    on ? 'border-foreground bg-foreground' : 'border-border'
                  }`}
                >
                  <Text
                    className={`text-base font-medium ${on ? 'text-background' : 'text-foreground'}`}
                  >
                    {m === 'bank' ? 'Bank transfer' : 'PayPal'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {method === 'bank' ? (
            <>
              <Field
                label="Account holder name"
                value={form.accountName}
                onChange={set('accountName')}
                error={errors.accountName}
              />
              <Field
                label="Bank name"
                value={form.bankName}
                onChange={set('bankName')}
                error={errors.bankName}
              />
              <Field
                label="Account number"
                value={form.accountNumber}
                onChange={set('accountNumber')}
                error={errors.accountNumber}
                keyboardType="number-pad"
                secure
              />
              <Field
                label="IFSC code"
                value={form.ifsc}
                onChange={set('ifsc')}
                error={errors.ifsc}
                placeholder="HDFC0001234"
                capitals
              />
            </>
          ) : (
            <Field
              label="PayPal email"
              value={form.email}
              onChange={set('email')}
              error={errors.email}
              keyboardType="email-address"
            />
          )}

          {save.isError ? (
            <Text accessibilityRole="alert" className="text-base text-destructive">
              {errorMessage(save.error)}
            </Text>
          ) : null}
          <View className="flex-row gap-2">
            <Button busy={save.isPending} onPress={submit}>
              {save.isPending ? 'Saving…' : 'Save payout details'}
            </Button>
            <Button variant="ghost" disabled={save.isPending} onPress={() => setEditing(false)}>
              Cancel
            </Button>
          </View>
        </>
      )}
    </View>
  );
}

/** One labelled field, with what is wrong said right under it. */
function Field({
  label,
  value,
  onChange,
  error,
  placeholder,
  keyboardType,
  secure = false,
  capitals = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
  keyboardType?: 'number-pad' | 'email-address';
  secure?: boolean;
  capitals?: boolean;
}) {
  const colors = useColors();
  return (
    <View className="gap-1">
      <Text className="text-sm font-semibold text-foreground">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        accessibilityLabel={label}
        keyboardType={keyboardType}
        secureTextEntry={secure}
        autoCapitalize={capitals ? 'characters' : 'none'}
        autoCorrect={false}
        className="min-h-[44px] border border-input bg-background px-3 text-base text-foreground"
      />
      {error ? (
        <Text accessibilityRole="alert" className="text-sm text-destructive">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <View className="w-1/2">
      <Text className="text-sm text-faint">{k}</Text>
      <Text className="font-mono text-lg text-foreground">{v}</Text>
    </View>
  );
}

function List({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
        {title}
      </Text>
      <View className="border border-border bg-card">{children}</View>
    </View>
  );
}

function Line({
  first,
  left,
  sub,
  right,
}: {
  first: boolean;
  left: string;
  sub: string;
  right: string;
}) {
  return (
    <View className={`flex-row items-center gap-3 p-3 ${first ? '' : 'border-t border-border'}`}>
      <View className="flex-1">
        <Text className="text-base text-foreground" numberOfLines={1}>
          {left}
        </Text>
        {sub ? <Text className="text-sm text-muted-foreground">{sub}</Text> : null}
      </View>
      <Text className="text-sm text-muted-foreground">{right}</Text>
    </View>
  );
}

function Quiet({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      hitSlop={6}
      onPress={onPress}
      className="min-h-[40px] justify-center self-start active:opacity-70"
    >
      <Text className="text-sm text-muted-foreground underline">{label}</Text>
    </Pressable>
  );
}
