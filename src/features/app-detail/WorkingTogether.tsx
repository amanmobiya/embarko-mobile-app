import { useMutation } from '@tanstack/react-query';
import { Switch, Text, View } from 'react-native';
import { toast } from 'sonner-native';

import { projectsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { invalidate } from '@/core/query/invalidate';
import type { Project } from '@/shared/types';

import { forgetPreviews } from './previews';

type Key = 'previewsEnabled' | 'previewDataCopy' | 'sourceDownloadEnabled';

const ROWS: { key: Key; label: string; hint: string }[] = [
  {
    key: 'previewsEnabled',
    label: 'Previews',
    hint: 'Changes from people who can contribute go to a preview first, at its own address. Someone who can edit puts them live.',
  },
  {
    key: 'previewDataCopy',
    label: 'New previews start with a copy of live’s data',
    hint: 'So a preview looks real. Off: every new preview starts empty.',
  },
  {
    key: 'sourceDownloadEnabled',
    label: 'People who can contribute can download the code',
    hint: 'Their AI starts from the latest code. People who can edit can always download it.',
  },
];

/**
 * Working together: what contributing means on this app (after the web
 * panel's WorkingTogether). Who can contribute is set on Members. Each switch
 * saves on its own.
 */
export function WorkingTogether({ project: p }: { project: Project }) {
  const companyId = useSession((s) => s.activeCompanyId);
  // Each setting is on unless the app says it's off (older answers leave them out).
  const value = (k: Key) => p[k] !== false;

  const set = useMutation({
    mutationFn: (v: { key: Key; on: boolean }) =>
      projectsApi.setCollaboration(companyId as string, p.id, { [v.key]: v.on }),
    onSuccess: () => {
      forgetPreviews(companyId, p.id);
      return companyId ? invalidate.project(companyId, p.id) : undefined;
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
        Working together
      </Text>
      <Text className="text-base text-muted-foreground">
        Who can contribute is set on Members. These decide what they can do.
      </Text>
      <View className="border-t border-border">
        {ROWS.map((r) => {
          // Copying data only matters while previews are on.
          const off = r.key === 'previewDataCopy' && !value('previewsEnabled');
          const on =
            set.isPending && set.variables?.key === r.key ? set.variables.on : value(r.key);
          return (
            <View key={r.key} className="flex-row items-start gap-4 border-b border-border py-3">
              <View className="flex-1">
                <Text className="text-base font-medium text-foreground">{r.label}</Text>
                <Text className="text-sm text-muted-foreground">{r.hint}</Text>
              </View>
              <Switch
                accessibilityLabel={r.label}
                value={on}
                disabled={set.isPending || off}
                onValueChange={(next) => set.mutate({ key: r.key, on: next })}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
}
