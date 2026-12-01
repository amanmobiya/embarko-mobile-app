import cronstrue from 'cronstrue';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';

import { deploymentsApi, previewsApi } from '@/core/api/endpoints';
import { errorMessage, HnsError } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { invalidate } from '@/core/query/invalidate';
import { Button } from '@/core/ui/Button';
import { useProject } from '@/features/app-detail/hooks';
import {
  forgetPreviews,
  freshCodeLink,
  usePreviewPick,
  usePreviews,
  type PreviewRow,
} from '@/features/app-detail/previews';
import { consoleRedoPreviewPrompt } from '@/shared/deployPrompt';
import type { Project, ScheduleChanges } from '@/shared/types';

type Step =
  | { kind: 'ask' }
  | { kind: 'schedules'; changes: ScheduleChanges }
  | { kind: 'behind'; liveVersion: string | null }
  | { kind: 'update' }
  | { kind: 'conflict'; files: { path: string; kind: string }[]; more: number }
  | { kind: 'busy' };

/** The plain words for how one file clashed. */
const CLASH: Record<string, string> = {
  both_changed: 'changed in both',
  both_added: 'added in both',
  deleted_in_live: 'removed in live, changed here',
  deleted_in_preview: 'removed here, changed in live',
  both_deleted: 'removed in both',
};

function timing(cron: string, timezone: string): string {
  let words: string;
  try {
    words = cronstrue.toString(cron, { use24HourTimeFormat: true, verbose: false });
  } catch {
    words = cron;
  }
  return `${words} (${timezone.replace(/_/g, ' ')})`;
}

/**
 * Put it live, and Bring in live's changes (after the web panel's
 * PutLiveDialog). The preview's exact version replaces live, nothing rebuilt.
 * Asks once; when the preview changes the app's scheduled tasks, lists them
 * and asks again; when live moved on, says so and offers to bring live's
 * changes in, or hands the redo to an AI.
 *
 * `start` is "update" when opened as Bring in live's changes.
 */
export default function PutLiveSheet() {
  const { projectId, previewId, start } = useLocalSearchParams<{
    projectId: string;
    previewId: string;
    start?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { project } = useProject(projectId);
  const row = usePreviews(project)?.find((r) => r.id === previewId) ?? null;

  return (
    <ScrollView
      className="bg-card"
      contentContainerClassName="gap-4 px-5 pt-8"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      {project && row ? (
        <Body project={project} row={row} start={start === 'update' ? 'update' : 'ask'} />
      ) : (
        <Text className="text-base text-muted-foreground">Loading the preview…</Text>
      )}
    </ScrollView>
  );
}

function Body({
  project: p,
  row,
  start,
}: {
  project: Project;
  row: PreviewRow;
  start: 'ask' | 'update';
}) {
  const router = useSafeRouter();
  const companyId = useSession((s) => s.activeCompanyId);
  const pick = usePreviewPick((s) => s.pick);
  const [step, setStep] = useState<Step>({ kind: start });
  const by = row.whoName && row.whoName !== 'You' ? `${row.whoName}’s change` : 'This change';

  /** Follow the switch to the end, then show live. */
  async function follow(deploymentId: string) {
    if (!companyId) return;
    const id = toast.loading(`Putting ${row.name} live…`);
    const until = Date.now() + 3 * 60_000;
    while (Date.now() < until) {
      await new Promise((r) => setTimeout(r, 3000));
      try {
        const d = await deploymentsApi.get(companyId, p.id, deploymentId);
        if (d.status === 'success') {
          toast.success(`${row.name} is live`, {
            id,
            description: 'You can put the old version back from Activity.',
          });
          forgetPreviews(companyId, p.id);
          void invalidate.project(companyId, p.id);
          pick(p.id, null);
          return;
        }
        if (d.status === 'failed') {
          toast.error('It couldn’t go live. Live is unchanged.', {
            id,
            description: d.errorDetail ?? undefined,
          });
          return;
        }
      } catch {
        // Ask again.
      }
    }
    toast('Still putting it live. It will show here when it’s done.', { id });
  }

  async function send(confirmSchedules: boolean) {
    if (!companyId) return;
    setStep({ kind: 'busy' });
    try {
      const out = await previewsApi.ship(companyId, p.id, row.id, confirmSchedules, true);
      router.back();
      // Live had moved on: nothing went live. Its changes are being brought in.
      if ('updating' in out) {
        toast.success(`Live changed while ${row.name} was waiting`, {
          description: `Embarko is bringing live’s update into ${row.name} and building a new version. Check it when it is ready, then put it live.`,
        });
        forgetPreviews(companyId, p.id);
        return;
      }
      void follow(out.deploymentId);
    } catch (e) {
      const body =
        e instanceof HnsError
          ? (e.payload as
              | {
                  scheduleChanges?: ScheduleChanges;
                  live?: { version: string } | null;
                  conflicts?: { path: string; kind: string }[];
                  more?: number;
                }
              | undefined)
          : undefined;
      if (e instanceof HnsError && e.code === 'merge_conflict') {
        setStep({ kind: 'conflict', files: body?.conflicts ?? [], more: body?.more ?? 0 });
        return;
      }
      if (e instanceof HnsError && e.code === 'confirm_schedule_changes' && body?.scheduleChanges) {
        setStep({ kind: 'schedules', changes: body.scheduleChanges });
        return;
      }
      if (e instanceof HnsError && e.code === 'preview_behind_live') {
        setStep({ kind: 'behind', liveVersion: body?.live?.version ?? null });
        return;
      }
      setStep({ kind: 'ask' });
      toast.error(errorMessage(e));
    }
  }

  async function bringIn() {
    if (!companyId) return;
    setStep({ kind: 'busy' });
    try {
      await previewsApi.update(companyId, p.id, row.id);
      router.back();
      toast.success(`Bringing live’s changes into ${row.name}`, {
        description: 'A new version of the preview is being built. It shows here when it is ready.',
      });
      forgetPreviews(companyId, p.id);
    } catch (e) {
      const body =
        e instanceof HnsError
          ? (e.payload as
              { conflicts?: { path: string; kind: string }[]; more?: number } | undefined)
          : undefined;
      if (e instanceof HnsError && e.code === 'merge_conflict') {
        setStep({ kind: 'conflict', files: body?.conflicts ?? [], more: body?.more ?? 0 });
        return;
      }
      if (e instanceof HnsError && e.code === 'already_up_to_date') {
        router.back();
        toast('Live hasn’t changed since this preview started', {
          description: 'There is nothing to bring in.',
        });
        return;
      }
      setStep({ kind: 'update' });
      toast.error(errorMessage(e));
    }
  }

  async function copyRedo() {
    const code = await freshCodeLink(companyId, p.id);
    Clipboard.setStringAsync(
      consoleRedoPreviewPrompt({ appSlug: p.slug, previewName: row.name, code }),
    ).then(
      () =>
        toast.success('Prompt copied', {
          description: 'Paste it into your AI, or send it to whoever made the preview.',
        }),
      () => toast.error('Couldn’t copy the prompt'),
    );
  }

  const busy = step.kind === 'busy';

  if (step.kind === 'behind') {
    return (
      <>
        <Title>The live app changed since this preview started</Title>
        <Text className="text-base text-muted-foreground">
          Live was updated{step.liveVersion ? ` (now ${step.liveVersion})` : ''} after {row.name}{' '}
          was made. Putting {row.name} live now would undo that update, so it can’t go live as it
          is.
        </Text>
        <Text className="text-base text-foreground">
          Embarko can bring live’s update into {row.name} for you and build a new version to check.
          If the two changed the same lines, an AI makes the change again on the latest code
          instead.
        </Text>
        <Button onPress={() => void bringIn()}>Bring in live’s changes</Button>
        <Button variant="outline" onPress={() => void copyRedo()}>
          Copy Embarko prompt
        </Button>
      </>
    );
  }

  if (step.kind === 'update' || (busy && start === 'update')) {
    return (
      <>
        <Title>Bring live’s changes into {row.name}?</Title>
        <Text className="text-base text-muted-foreground">
          Embarko combines the live app’s newer code with {row.name} and builds a new version of the
          preview. Live is not touched, and the old version of the preview stays until the new one
          works.
        </Text>
        <Button busy={busy} onPress={() => void bringIn()}>
          {busy ? 'Combining…' : 'Bring in live’s changes'}
        </Button>
        <Button variant="ghost" disabled={busy} onPress={() => router.back()}>
          Not now
        </Button>
      </>
    );
  }

  if (step.kind === 'conflict') {
    return (
      <>
        <Title>Live and this preview changed the same lines</Title>
        <Text className="text-base text-muted-foreground">
          Embarko couldn’t combine them for you. Nothing was changed: live and {row.name} are as
          they were.
        </Text>
        <View className="gap-1">
          {step.files.map((f) => (
            <Text key={f.path} className="text-sm text-foreground">
              <Text className="font-medium">{f.path}</Text>{' '}
              <Text className="text-muted-foreground">({CLASH[f.kind] ?? 'changed in both'})</Text>
            </Text>
          ))}
          {step.more > 0 ? (
            <Text className="text-sm text-muted-foreground">…and {step.more} more</Text>
          ) : null}
        </View>
        <Text className="text-base text-foreground">
          Ask an AI to make the same change on the latest code in a new preview. Check that preview,
          then put it live.
        </Text>
        <Button onPress={() => void copyRedo()}>Copy Embarko prompt</Button>
        <Button variant="ghost" onPress={() => router.back()}>
          Close
        </Button>
      </>
    );
  }

  return (
    <>
      <Title>Put {row.name} live?</Title>
      <Text className="text-base text-muted-foreground">
        {by} becomes what everyone sees. It is the exact version you looked at, nothing rebuilt.
      </Text>
      <View className="gap-1">
        <Text className="text-base text-foreground">
          • The app keeps its own settings and secret keys, web address and data.
        </Text>
        <Text className="text-base text-foreground">
          • Anything typed into the preview stays in the preview.
        </Text>
        <Text className="text-base text-foreground">
          • You can put today’s version back from Activity.
        </Text>
      </View>
      {step.kind === 'schedules' ? (
        <View className="gap-1 border border-warning p-3">
          <Text className="text-base font-medium text-foreground">
            This also changes the app’s scheduled tasks
          </Text>
          {step.changes.added.map((s) => (
            <Text key={`a${s.path}`} className="text-sm text-foreground">
              Adds: {timing(s.cron, s.timezone)}, {s.path}
            </Text>
          ))}
          {step.changes.changed.map((s) => (
            <Text key={`c${s.path}`} className="text-sm text-foreground">
              Changes {s.path}: {timing(s.to.cron, s.to.timezone)}
            </Text>
          ))}
          {step.changes.removed.map((s) => (
            <Text key={`r${s.path}`} className="text-sm text-foreground">
              Removes: {timing(s.cron, s.timezone)}, {s.path}
            </Text>
          ))}
        </View>
      ) : null}
      <Button busy={busy} onPress={() => void send(step.kind === 'schedules')}>
        {busy ? 'Putting it live…' : 'Put it live'}
      </Button>
      <Button variant="ghost" disabled={busy} onPress={() => router.back()}>
        Cancel
      </Button>
    </>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return (
    <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
      {children}
    </Text>
  );
}
