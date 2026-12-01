import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { Pressable, ScrollView, Text } from 'react-native';

import { usePermissions } from '@/core/auth/usePermissions';
import { EmptyNote, PageFrame } from '@/features/app-detail/PageFrame';
import { PutOnline } from '@/features/home/PutOnline';
import { HOME } from '@/features/home/strings';
import { useProjects } from '@/features/home/useProjects';

/**
 * Connect your AI: a one-time step with one job, Copy Embarko prompt (after
 * the web panel's connect page). The Embarko key is made silently and put
 * inside the prompt. Keys are listed only under Settings → Developer, one
 * quiet link away for an AI that asks for one.
 */
export default function ConnectScreen() {
  const router = useSafeRouter();
  const { can, settled } = usePermissions();
  const allowed = !settled || can('tokens.manage');
  const count = useProjects().data?.length ?? 0;

  return (
    <PageFrame title="Connect your AI">
      {!allowed ? (
        <EmptyNote title="You don’t have permission to do that.">
          An Owner or Admin can connect an AI to this workspace.
        </EmptyNote>
      ) : (
        <ScrollView contentContainerClassName="gap-5 px-5 pb-12 pt-4">
          <Text className="text-base text-muted-foreground">Then deploy by just asking.</Text>
          <PutOnline steps={HOME.putOnlineSteps} appCount={count} />
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/settings/developer')}
            className="mt-4 min-h-[44px] justify-center border-t border-border pt-4 active:opacity-70"
          >
            <Text className="text-sm text-muted-foreground">
              Your AI asked for a key?{' '}
              <Text className="font-medium text-foreground underline">
                Get one in Settings → Developer
              </Text>
            </Text>
          </Pressable>
        </ScrollView>
      )}
    </PageFrame>
  );
}
