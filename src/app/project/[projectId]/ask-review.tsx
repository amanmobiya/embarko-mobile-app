import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';

import { previewsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { useProject } from '@/features/app-detail/hooks';
import { forgetPreviews, usePreviews } from '@/features/app-detail/previews';

/**
 * Ask for a review: the maker of a preview who can't put it live asks the
 * people who can (after the web panel's AskReviewDialog). They get an email
 * with a link to the preview and this note.
 */
export default function AskReviewSheet() {
  const { projectId, previewId } = useLocalSearchParams<{ projectId: string; previewId: string }>();
  const router = useSafeRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const companyId = useSession((s) => s.activeCompanyId);
  const { project } = useProject(projectId);
  const row = usePreviews(project)?.find((r) => r.id === previewId) ?? null;
  const [note, setNote] = useState(row?.note?.text ?? '');

  const ask = useMutation({
    mutationFn: () =>
      previewsApi.ready(companyId as string, projectId, previewId, note.trim() || undefined),
    onSuccess: (r) => {
      toast.success(
        r.notified > 0
          ? `Asked ${r.notified === 1 ? '1 person' : `${r.notified} people`} to look at ${row?.name ?? 'the preview'}`
          : `${row?.name ?? 'The preview'} is marked ready to look at`,
        {
          description:
            r.notified > 0
              ? undefined
              : 'Nobody else can put it live, so there was no one to email.',
        },
      );
      forgetPreviews(companyId, projectId);
      router.back();
    },
  });

  return (
    <View className="gap-3 bg-card px-5 pt-8" style={{ paddingBottom: insets.bottom + 24 }}>
      <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
        Ask for a review
      </Text>
      <Text className="text-base text-muted-foreground">
        Everyone who can put changes live gets an email with a link to this preview. Say what you
        changed so they know what to look at.
      </Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="For example: a bigger header with the shop name, and the checkout button is easier to find."
        placeholderTextColor={colors.mutedForeground}
        accessibilityLabel="What you changed"
        multiline
        textAlignVertical="top"
        className="min-h-[96px] border border-input bg-background p-3 text-base text-foreground"
      />
      {ask.isError ? (
        <Text accessibilityRole="alert" className="text-sm text-destructive">
          {errorMessage(ask.error)}
        </Text>
      ) : null}
      <Button busy={ask.isPending} onPress={() => ask.mutate()}>
        Ask for a review
      </Button>
    </View>
  );
}
