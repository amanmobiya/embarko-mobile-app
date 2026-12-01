import { useSafeRouter } from '@/core/navigation/useSafeRouter';
import type { ComponentType } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { useCopyPrompt } from '@/core/prompt/useCopyPrompt';
import { useColors } from '@/core/ui/colors';
import {
  ChartColumn,
  Check,
  ChevronRight,
  FileText,
  Globe,
  History,
  KeyRound,
  Settings2,
  WandSparkles,
} from '@/core/ui/icons';
import { consoleAppTaskPrompt } from '@/shared/deployPrompt';
import { appHost } from '@/shared/site';
import type { Project } from '@/shared/types';

import { APP } from './strings';

/**
 * The app's Details tab: everything technical, one level down from the app
 * (after the web panel's Details page). Each item says what it is in one
 * line, then the sentence to say to your AI, with Copy prompt. The AI does
 * the work (hostnsoft CLAUDE.md §8).
 *
 * Someone who can only open the app gets the app, not its hosting: one calm
 * line instead.
 */
type Item = {
  seg: string;
  /** The page this row opens, once that page is built. */
  page?: 'domain' | 'secrets' | 'files' | 'versions' | 'visits' | 'settings';
  name: string;
  line: string;
  ask: string;
  topic: string;
  icon: ComponentType<{ size?: number; color?: string }>;
  serverOnly?: boolean;
};

function itemsFor(project: Project): Item[] {
  return [
    {
      seg: 'domain',
      page: 'domain',
      name: 'Address and domain',
      line: `${appHost(project.slug)}. Add your own domain any time.`,
      ask: 'Put my app on our own domain.',
      topic: 'custom-domain',
      icon: Globe,
    },
    {
      seg: 'environment',
      page: 'secrets',
      name: 'Secrets',
      line: 'Keys and settings your app needs, kept out of the code.',
      ask: 'My app needs a key. Keep it secret and give it to the app.',
      topic: 'env-vars',
      icon: KeyRound,
      serverOnly: true,
    },
    {
      seg: 'files',
      page: 'files',
      name: 'Files',
      line: 'Uploads and exports, each with its own link.',
      ask: 'Let people upload files to my app.',
      topic: 'files',
      icon: FileText,
    },
    {
      seg: 'deployments',
      page: 'versions',
      name: 'Versions',
      line: 'Every update, and putting an earlier one back.',
      ask: 'The last update broke my app. Put the version before it back.',
      topic: 'rollback',
      icon: History,
    },
    {
      seg: 'visits',
      page: 'visits',
      name: 'Visits and jobs',
      line: 'Who is using it, what it does on a timer, and past crashes.',
      ask: 'How is my app doing this week?',
      topic: 'analytics',
      icon: ChartColumn,
    },
    {
      seg: 'settings',
      page: 'settings',
      name: 'Name, alerts and removal',
      line: 'Rename it, choose who hears when it breaks, move or remove it.',
      ask: 'Give my app a shorter address.',
      topic: 'rename',
      icon: Settings2,
    },
  ];
}

export function DetailsTab({ project, mayAsk }: { project: Project; mayAsk: boolean }) {
  const router = useSafeRouter();
  const items = itemsFor(project).filter((it) => !(it.serverOnly && project.kind === 'static'));
  return (
    <ScrollView contentContainerClassName="pb-10">
      {!mayAsk ? (
        <Text className="px-5 pt-4 text-sm text-muted-foreground">{APP.canSeeOnly}</Text>
      ) : null}
      {items.map((item) => (
        <DetailRow
          key={item.seg}
          item={item}
          appName={project.slug}
          mayAsk={mayAsk}
          onOpen={
            item.page
              ? () =>
                  router.push({
                    pathname: `/project/[projectId]/${item.page!}`,
                    params: { projectId: project.id },
                  })
              : undefined
          }
        />
      ))}
    </ScrollView>
  );
}

function DetailRow({
  item,
  appName,
  mayAsk,
  onOpen,
}: {
  item: Item;
  appName: string;
  mayAsk: boolean;
  onOpen?: () => void;
}) {
  const colors = useColors();
  const prompt = useCopyPrompt({
    event: { name: 'app_prompt_copied', props: { item: item.seg } },
    build: () => consoleAppTaskPrompt({ appName, ask: item.ask, topic: item.topic }),
  });
  const copied = prompt.phase === 'copied';
  const CopyIcon = copied ? Check : WandSparkles;
  const Icon = item.icon;

  return (
    <View className="flex-row gap-4 border-b border-border px-5 py-4">
      <View className="h-9 w-9 items-center justify-center border border-border bg-elevated">
        <Icon size={18} color={colors.foreground} />
      </View>
      <View className="flex-1 gap-1">
        {/* The name and line are one target: they open the page. Copy prompt
            below is its own target and only copies. */}
        <Pressable
          accessibilityRole={onOpen ? 'button' : undefined}
          disabled={!onOpen}
          onPress={onOpen}
          className="flex-row items-center gap-2 active:opacity-70"
        >
          <View className="flex-1 gap-1">
            <Text className="text-base font-bold text-foreground">{item.name}</Text>
            <Text className="text-sm text-muted-foreground">{item.line}</Text>
          </View>
          {onOpen ? <ChevronRight size={18} color={colors.mutedForeground} /> : null}
        </Pressable>
        {mayAsk ? (
          <View className="mt-1.5 gap-1">
            <Text className="text-sm italic text-foreground">“{item.ask}”</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${APP.copyPrompt}: ${item.ask}`}
              onPress={() => void prompt.copy()}
              className="min-h-[36px] flex-row items-center gap-1.5 self-start active:opacity-70"
            >
              <CopyIcon size={14} color={colors.foreground} />
              <Text className="text-sm font-medium text-foreground">
                {copied ? APP.pasteInAi : APP.copyPrompt}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** For someone who can only open the app. */
export function DetailsNotYours() {
  return (
    <View className="m-5 gap-1 bg-card p-5">
      <Text className="text-base font-semibold text-foreground">{APP.canOnlyUse}</Text>
      <Text className="text-base text-muted-foreground">{APP.canOnlyUseLine}</Text>
    </View>
  );
}
