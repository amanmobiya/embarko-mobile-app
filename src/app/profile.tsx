import { useMutation } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import type { ComponentType } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { toast } from 'sonner-native';

import { profileApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { keys } from '@/core/query/keys';
import { queryClient } from '@/core/query/queryClient';
import { Avatar } from '@/core/ui/Avatar';
import { Button } from '@/core/ui/Button';
import { useColors } from '@/core/ui/colors';
import { confirm } from '@/core/ui/confirm';
import { ArrowUpRight, ChevronRight, Compass, Gift, Sparkles } from '@/core/ui/icons';
import { PageFrame } from '@/features/app-detail/PageFrame';
import { pickPhoto } from '@/features/profile/photo';
import { EXPLORE_MORE_URL } from '@/shared/site';

/**
 * Your profile: how members see you, in every workspace you're in (after the
 * web panel's profile page). Reached from the workspace menu. Settings is the
 * workspace's page and holds nothing personal.
 *
 * Showcase, Refer & earn and Explore more are here: they are yours to visit,
 * not the workspace's.
 */
export default function ProfileScreen() {
  const router = useSafeRouter();
  const me = useSession((s) => s.me);
  const companyId = useSession((s) => s.activeCompanyId);
  const refreshSession = useSession((s) => s.refresh);
  const { can } = usePermissions();

  // Your face is on Members and on the apps you added: read those again.
  const changed = async () => {
    await refreshSession();
    if (companyId) {
      void queryClient.invalidateQueries({ queryKey: keys.members(companyId) });
      void queryClient.invalidateQueries({ queryKey: keys.projects(companyId) });
    }
  };

  const upload = useMutation({
    mutationFn: async () => {
      const photo = await pickPhoto();
      if (!photo) return false;
      await profileApi.uploadPhoto(photo);
      return true;
    },
    onSuccess: async (done) => {
      if (!done) return;
      toast.success('Photo updated. Members see it next to your name.');
      await changed();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => profileApi.removePhoto(),
    onSuccess: async () => {
      toast.success('Photo removed. Members see your initials.');
      await changed();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const busy = upload.isPending || remove.isPending;
  const hasPhoto = !!me?.avatarUrl;

  return (
    <PageFrame title="Your profile">
      <ScrollView contentContainerClassName="gap-8 px-5 pb-12 pt-4">
        <Text className="text-base text-muted-foreground">
          How members see you, in every workspace you’re in.
        </Text>

        <View className="gap-3">
          <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
            Photo
          </Text>
          <Text className="text-base text-muted-foreground">
            Shown next to your name on Members and the apps you add.
          </Text>
          <View className="flex-row items-center gap-4">
            <Avatar name={me?.name ?? null} email={me?.email} avatarUrl={me?.avatarUrl} size={72} />
            <View className="gap-2">
              <Button
                variant="outline"
                busy={upload.isPending}
                disabled={busy}
                onPress={() => upload.mutate()}
              >
                {upload.isPending ? 'Saving…' : hasPhoto ? 'Change photo' : 'Add a photo'}
              </Button>
              {hasPhoto ? (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onPress={() =>
                    confirm({
                      title: 'Remove your photo?',
                      body: 'Members see your initials.',
                      cta: 'Remove photo',
                      destructive: true,
                      onConfirm: () => remove.mutate(),
                    })
                  }
                >
                  {remove.isPending ? 'Removing…' : 'Remove photo'}
                </Button>
              ) : null}
            </View>
          </View>
        </View>

        <View className="gap-3">
          <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
            Account
          </Text>
          <Fact k="Name" v={me?.name || '—'} />
          <Fact k="Email" v={me?.email || '—'} />
        </View>

        <View className="border-t border-border">
          {/* A Billing member sees no apps, so the Showcase leads nowhere for them. */}
          {can('app.view') ? (
            <Row icon={Sparkles} label="Showcase" onPress={() => router.push('/showcase')} />
          ) : null}
          <Row icon={Gift} label="Refer & earn" onPress={() => router.push('/refer')} />
          {/* Leaves the app for Walkover's other apps. */}
          <Row
            icon={Compass}
            label="Explore more"
            external
            onPress={() => void Linking.openURL(EXPLORE_MORE_URL).catch(() => {})}
          />
        </View>
      </ScrollView>
    </PageFrame>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <View>
      <Text className="text-sm text-faint">{k}</Text>
      <Text className="text-base text-foreground" selectable>
        {v}
      </Text>
    </View>
  );
}

function Row({
  icon: Icon,
  label,
  external = false,
  onPress,
}: {
  icon: ComponentType<{ size?: number; color?: string }>;
  label: string;
  external?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const End = external ? ArrowUpRight : ChevronRight;
  return (
    <Pressable
      accessibilityRole={external ? 'link' : 'button'}
      onPress={onPress}
      className="min-h-[56px] flex-row items-center gap-3 border-b border-border active:bg-muted"
    >
      <Icon size={20} color={colors.mutedForeground} />
      <Text className="flex-1 text-base text-foreground">{label}</Text>
      <End size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}
