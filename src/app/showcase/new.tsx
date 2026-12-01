import { useMutation } from '@tanstack/react-query';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { useState } from 'react';
import { ScrollView, Switch, Text, TextInput, View } from 'react-native';

import { showcaseApi } from '@/core/api/endpoints';
import { HnsError, isUnreachable } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { keys } from '@/core/query/keys';
import { queryClient } from '@/core/query/queryClient';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { EmptyNote, PageFrame } from '@/features/app-detail/PageFrame';
import { addressHelp, useAddressCheck } from '@/features/showcase/useAddressCheck';
import { normalizeWhileTyping, SLUG_MAX, slugFromName } from '@/shared/showcaseAddress';
import { SITE_HOST } from '@/shared/site';

const NAME_MAX = 80;
const INTRO_MAX = 200;

/**
 * Create a showcase page: one page for an event, a class or a demo day, that
 * anyone on Embarko can add an app to (after the web panel's
 * NewShowcaseForm).
 *
 * The address makes itself from the name ("Indore AI Hack Day" →
 * indore-ai-hack-day) until it is typed by hand. The page's own look and
 * extra content are left to your AI, from the page's screen.
 */
export default function NewShowcaseScreen() {
  const router = useSafeRouter();
  const colors = useColors();
  const companyId = useSession((s) => s.activeCompanyId);
  const canCreate = usePermissions().can('workspace.manage');
  const [name, setName] = useState('');
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  const [intro, setIntro] = useState('');
  const [autoApprove, setAutoApprove] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  // Follows the name until the address is typed by hand.
  const rawSlug = typedSlug ?? slugFromName(name);
  const { slug, state } = useAddressCheck(rawSlug);
  const help = addressHelp(state, typedSlug === null && !!name.trim());
  const title = name.trim();
  const ready = !!title && (state === 'free' || state === 'unknown');

  const create = useMutation({
    mutationFn: () =>
      showcaseApi.createCollection(companyId as string, {
        slug,
        title,
        intro: intro.trim() || null,
        autoApprove,
      }),
    onMutate: () => setFormError(null),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: keys.showcasePages(companyId ?? 'none') });
      router.replace({
        pathname: '/showcase/[collectionId]',
        params: { collectionId: created.id },
      });
    },
    onError: (e) => {
      if (e instanceof HnsError && e.code === 'SHOWCASE_SLUG_TAKEN') {
        void queryClient.invalidateQueries({ queryKey: ['showcase-address', slug] });
        setFormError('Someone already uses this address. Try another.');
      } else if (isUnreachable(e)) {
        setFormError('Couldn’t reach Embarko. Check your connection and try again.');
      } else {
        setFormError(`Couldn’t create the page. ${e instanceof Error ? e.message : ''}`.trim());
      }
    },
  });

  if (!canCreate) {
    return (
      <PageFrame title="Create a showcase page">
        <EmptyNote title="You don’t have permission to do that.">
          An Owner or Admin can create a showcase page.
        </EmptyNote>
      </PageFrame>
    );
  }

  return (
    <PageFrame title="Create a showcase page">
      <ScrollView
        contentContainerClassName="gap-5 px-5 pb-12 pt-4"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Text className="text-base text-muted-foreground">Everyone’s apps live on one link.</Text>

        <View className="gap-1.5">
          <Text className="text-sm font-semibold text-foreground">Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Indore AI Hack Day"
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Name"
            maxLength={NAME_MAX}
            autoFocus
            className="min-h-[44px] border border-input bg-card px-3 text-base text-foreground"
          />
          {name.length >= NAME_MAX - 20 ? (
            <Text className="text-xs text-muted-foreground">{NAME_MAX - name.length} left</Text>
          ) : null}
        </View>

        <View className="gap-1.5">
          <Text className="text-sm font-semibold text-foreground">Address</Text>
          <View className="min-h-[44px] flex-row items-center border border-input bg-card px-3">
            <Text className="font-mono text-sm text-muted-foreground">{SITE_HOST}/showcase/</Text>
            <TextInput
              value={rawSlug}
              onChangeText={(text) => setTypedSlug(normalizeWhileTyping(text))}
              placeholder="your-showcase"
              placeholderTextColor={colors.mutedForeground}
              accessibilityLabel="Address"
              maxLength={SLUG_MAX}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              className="flex-1 font-mono text-base text-foreground"
            />
          </View>
          <Text
            accessibilityLiveRegion="polite"
            className={`text-sm ${
              help.bad
                ? 'text-destructive'
                : state === 'free'
                  ? 'text-success-ink'
                  : 'text-muted-foreground'
            }`}
          >
            {help.text}
          </Text>
        </View>

        <View className="gap-1.5">
          <Text className="text-sm font-semibold text-foreground">
            One line about it <Text className="font-normal text-muted-foreground">(optional)</Text>
          </Text>
          <TextInput
            value={intro}
            onChangeText={setIntro}
            placeholder="e.g. 48 hours, 60 teams. Add your app before Sunday 6 pm."
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="One line about it"
            maxLength={INTRO_MAX}
            multiline
            textAlignVertical="top"
            className="min-h-[72px] border border-input bg-card p-3 text-base text-foreground"
          />
          {intro.length >= INTRO_MAX - 40 ? (
            <Text className="text-xs text-muted-foreground">{INTRO_MAX - intro.length} left</Text>
          ) : null}
        </View>

        <View className="flex-row items-start gap-3">
          <Switch
            accessibilityLabel="Put new apps on the page at once"
            value={autoApprove}
            onValueChange={setAutoApprove}
          />
          <View className="flex-1">
            <Text className="text-base text-foreground">Put new apps on the page at once</Text>
            <Text className="text-sm text-muted-foreground">
              Off: new apps wait for your approval. You can change this later.
            </Text>
          </View>
        </View>

        {formError ? (
          <Text accessibilityRole="alert" className="text-base text-destructive">
            {formError}
          </Text>
        ) : null}

        <View className="flex-row gap-2">
          <Button busy={create.isPending} disabled={!ready} onPress={() => create.mutate()}>
            {create.isPending ? 'Creating…' : 'Create showcase page'}
          </Button>
          <Button variant="ghost" disabled={create.isPending} onPress={() => router.back()}>
            Cancel
          </Button>
        </View>
      </ScrollView>
    </PageFrame>
  );
}
