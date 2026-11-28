import { useQuery } from '@tanstack/react-query';
import cronstrue from 'cronstrue';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { alertsApi, analyticsApi, ANALYTICS_UNAVAILABLE, schedulesApi } from '@/core/api/endpoints';
import { errorMessage, HnsError } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { keys } from '@/core/query/keys';
import { STALE } from '@/core/query/queryClient';
import { useAppCan, useProject } from '@/features/app-detail/hooks';
import { EmptyNote, PageFrame } from '@/features/app-detail/PageFrame';
import { relativeTime, untilTime } from '@/shared/format';
import type {
  AnalyticsRange,
  Incident,
  ProjectAnalytics,
  Schedule,
  TrafficSeriesPoint,
} from '@/shared/types';

const RANGES: { value: AnalyticsRange; label: string }[] = [
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: 'all', label: 'All time' },
];

/* Named for what the visitor got, not the status class. */
const OUTCOMES = [
  { value: '2xx', label: 'Served fine' },
  { value: '3xx', label: 'Redirected' },
  { value: '4xx', label: 'Not found' },
  { value: '5xx', label: 'App errors' },
] as const;

const count = (n: number) => n.toLocaleString();
/** Speed is null when nothing was served, which is not the same as 0 ms. */
const ms = (value: number | null) => (value === null ? '—' : `${Math.round(value)} ms`);

/**
 * Visits and jobs: who is using the app, what it does on a timer, and past
 * crashes (after the web panel's Visits page). For whoever looks after the
 * app.
 *
 * Every number here comes from the API already added up for the chosen
 * period. The app draws them; it works nothing out.
 */
export default function VisitsPage() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const { project } = useProject(projectId);
  const looksAfter = useAppCan(projectId)('app.logs');

  return (
    <PageFrame title="Visits and jobs" appName={project?.name}>
      {!looksAfter ? (
        <EmptyNote title="You can open and use this app.">
          To change it, ask the person who added it, or a workspace Owner or Admin, for Can edit.
        </EmptyNote>
      ) : (
        <ScrollView contentContainerClassName="gap-8 px-5 pb-10 pt-4">
          <Visits projectId={projectId} isStatic={project?.kind === 'static'} />
          <Jobs projectId={projectId} />
          <Crashes projectId={projectId} />
        </ScrollView>
      )}
    </PageFrame>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
      {children}
    </Text>
  );
}

function Visits({ projectId, isStatic }: { projectId: string; isStatic: boolean }) {
  const companyId = useSession((s) => s.activeCompanyId);
  const [range, setRange] = useState<AnalyticsRange>('24h');

  const { data, error, isPending } = useQuery<ProjectAnalytics>({
    queryKey: keys.analytics(companyId ?? 'none', projectId, range),
    queryFn: () => analyticsApi.project(companyId as string, projectId, range),
    enabled: !!companyId,
    staleTime: STALE.list,
    // Keep the last period on screen while the next one loads.
    placeholderData: (previous) => previous,
  });
  // Down, not idle: said plainly, never shown as zeroes.
  const unavailable = error instanceof HnsError && error.status === ANALYTICS_UNAVAILABLE;
  const traffic = unavailable ? null : data?.traffic;
  const usage = unavailable ? null : data?.resourceUsage;

  return (
    <View className="gap-4">
      <Heading>Visits</Heading>
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {RANGES.map((option) => {
          const on = range === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => setRange(option.value)}
              className={`h-9 justify-center border px-3 active:opacity-70 ${
                on ? 'border-foreground bg-foreground' : 'border-border'
              }`}
            >
              <Text className={`text-sm font-medium ${on ? 'text-background' : 'text-foreground'}`}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {unavailable ? (
        <Text className="text-base text-muted-foreground">
          Analytics are temporarily unavailable for this app. This says nothing about whether it is
          being used — traffic is still being served.
        </Text>
      ) : error && !data ? (
        <Text accessibilityRole="alert" className="text-base text-destructive">
          {errorMessage(error)}
        </Text>
      ) : isPending && !data ? (
        <Text className="text-base text-muted-foreground">Loading visits…</Text>
      ) : null}

      {traffic && usage ? (
        <>
          <View className="flex-row flex-wrap gap-y-4">
            <Fact k="Times loaded" v={count(traffic.totalRequests)} />
            <Fact
              k="Errors"
              v={count(traffic.statusBreakdown['4xx'] + traffic.statusBreakdown['5xx'])}
            />
            <Fact k="Usual speed" v={ms(traffic.latencyMs.p50)} />
            <Fact k="Slowest speed" v={ms(traffic.latencyMs.p95)} />
            {/* current is null when the app isn't running, so neither number is invented as a zero. */}
            {!isStatic ? (
              <>
                <Fact
                  k="Processor in use"
                  v={usage.current ? `${usage.current.cpuPercent.toFixed(1)}%` : 'Not running'}
                />
                <Fact
                  k="Memory in use"
                  v={usage.current ? `${Math.round(usage.current.memoryMb)} MB` : 'Not running'}
                />
              </>
            ) : null}
          </View>

          {traffic.totalRequests === 0 ? (
            <Text className="border border-dashed border-input bg-card px-4 py-6 text-center text-base text-muted-foreground">
              Nobody has opened this app in this period yet.
            </Text>
          ) : (
            <>
              <TrafficChart series={traffic.series} range={range} />
              {traffic.topPaths.length > 0 ? (
                <View className="gap-2">
                  <Text className="text-xs font-semibold uppercase text-faint">
                    Most opened pages
                  </Text>
                  {traffic.topPaths.map((row) => (
                    <View key={row.path} className="flex-row gap-3">
                      <Text
                        className="flex-1 font-mono text-sm text-muted-foreground"
                        numberOfLines={1}
                      >
                        {row.path}
                      </Text>
                      <Text className="font-mono text-sm text-foreground">
                        {count(row.requests)}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          )}

          <View className="flex-row flex-wrap gap-y-3">
            {OUTCOMES.map((bucket) => (
              <View key={bucket.value} className="w-1/2">
                <Text className="text-sm text-faint">{bucket.label}</Text>
                <Text className="font-mono text-base text-foreground">
                  {count(traffic.statusBreakdown[bucket.value])}
                </Text>
              </View>
            ))}
          </View>
        </>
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

/** The label under the chart's ends. Long periods are dated; a day is clock time. */
function bucketLabel(iso: string, range: AnalyticsRange): string {
  const d = new Date(iso);
  return range === '24h'
    ? d.toLocaleTimeString([], { hour: 'numeric' })
    : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

/** The most bars the chart draws. A longer series keeps its latest ones. */
const MAX_BARS = 90;
const CHART_HEIGHT = 120;

/**
 * Times loaded per period, as plain bars, with errors in red on top. Drawn
 * with ordinary views: a bar is one box, so there is no chart library to load
 * and nothing to animate.
 */
function TrafficChart({ series, range }: { series: TrafficSeriesPoint[]; range: AnalyticsRange }) {
  const shown = series.length > MAX_BARS ? series.slice(-MAX_BARS) : series;
  const peak = shown.reduce((max, p) => Math.max(max, p.requests), 0);
  if (shown.length === 0 || peak === 0) return null;
  const first = shown[0];
  const last = shown[shown.length - 1];

  return (
    <View
      accessible
      accessibilityLabel={`Times loaded, from ${bucketLabel(first.bucketStart, range)} to ${bucketLabel(
        last.bucketStart,
        range,
      )}. The busiest had ${count(peak)}.`}
      className="gap-1.5"
    >
      <Text className="text-xs font-semibold uppercase text-faint">Times loaded</Text>
      <View
        className="flex-row items-end gap-px border-b border-border"
        style={{ height: CHART_HEIGHT }}
      >
        {shown.map((p) => {
          const total = (p.requests / peak) * CHART_HEIGHT;
          const bad = p.requests > 0 ? (Math.min(p.errors, p.requests) / p.requests) * total : 0;
          return (
            <View key={p.bucketStart} className="flex-1 justify-end">
              {bad > 0 ? <View className="bg-destructive" style={{ height: bad }} /> : null}
              <View className="bg-info" style={{ height: Math.max(total - bad, 0) }} />
            </View>
          );
        })}
      </View>
      <View className="flex-row justify-between">
        <Text className="text-xs text-muted-foreground">
          {bucketLabel(first.bucketStart, range)}
        </Text>
        <Text className="text-xs text-muted-foreground">Peak {count(peak)}</Text>
        <Text className="text-xs text-muted-foreground">
          {bucketLabel(last.bucketStart, range)}
        </Text>
      </View>
    </View>
  );
}

/** "At 09:00, Monday through Friday (Asia/Kolkata)". Falls back to the raw expression. */
function describeTiming(cron: string, timezone: string): string {
  let words: string;
  try {
    words = cronstrue.toString(cron, { use24HourTimeFormat: true, verbose: false });
  } catch {
    words = cron;
  }
  return timezone === 'UTC' ? `${words} (UTC)` : `${words} (${timezone.replace(/_/g, ' ')})`;
}

function Jobs({ projectId }: { projectId: string }) {
  const companyId = useSession((s) => s.activeCompanyId);
  const { data } = useQuery({
    queryKey: keys.schedules(companyId ?? 'none', projectId),
    queryFn: () => schedulesApi.list(companyId as string, projectId),
    enabled: !!companyId,
    staleTime: STALE.list,
  });
  // An app with no jobs has no section, as on the web.
  if (!data || data.schedules.length === 0) return null;
  const failing = data.schedules.some((s) => s.failing);

  return (
    <View className="gap-3">
      <Heading>Scheduled jobs</Heading>
      <Text className="text-base text-muted-foreground">
        {failing
          ? 'One of this app’s jobs is failing. Its fix is on the Activity tab.'
          : 'Embarko runs these on time, even when nobody is using the app.'}
      </Text>
      <View className="border border-border bg-card">
        {data.schedules.map((s, i) => (
          <JobRow key={s.id} schedule={s} first={i === 0} />
        ))}
      </View>
    </View>
  );
}

function JobRow({ schedule: s, first }: { schedule: Schedule; first: boolean }) {
  const last = s.lastRun;
  const lastRun = !last
    ? { word: 'Not yet', text: 'text-muted-foreground', when: '' }
    : last.outcome === 'running'
      ? { word: 'Running now', text: 'text-foreground', when: '' }
      : last.outcome === 'ok'
        ? { word: 'Worked', text: 'text-success-ink', when: relativeTime(last.startedAt) }
        : last.outcome === 'skipped'
          ? { word: 'Skipped', text: 'text-foreground', when: relativeTime(last.startedAt) }
          : {
              word: `Failed${s.consecutiveFailures > 1 ? ` ${s.consecutiveFailures} times in a row` : ''}`,
              text: 'text-destructive',
              when: relativeTime(last.startedAt),
            };
  const said = last?.outcome === 'failed' ? (last.error ?? last.responseExcerpt) : null;

  return (
    <View className={`gap-1 p-3 ${first ? '' : 'border-t border-border'}`}>
      <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
        {s.name || `GET ${s.path}`}
      </Text>
      <Text className="text-sm text-muted-foreground">{describeTiming(s.cron, s.timezone)}</Text>
      <Text className="text-sm text-muted-foreground">
        Last run: <Text className={`font-medium ${lastRun.text}`}>{lastRun.word}</Text>
        {lastRun.when ? ` ${lastRun.when}` : ''}
        {last?.outcome === 'skipped' ? ' the run before was still going' : ''}
      </Text>
      {said ? (
        <Text className="text-sm text-muted-foreground" numberOfLines={2}>
          {said}
        </Text>
      ) : null}
      <Text className="text-sm text-muted-foreground">
        Next run: {s.enabled && s.nextRunAt ? untilTime(s.nextRunAt) : 'Paused'}
      </Text>
    </View>
  );
}

const WHAT_HAPPENED: Record<Incident['kind'], string> = {
  down: 'Went down',
  crash_loop: 'Kept crashing',
  oom: 'Ran out of memory',
  wake_failed: 'Didn’t start for a visitor',
};

function Crashes({ projectId }: { projectId: string }) {
  const companyId = useSession((s) => s.activeCompanyId);
  const { data } = useQuery({
    queryKey: keys.incidents(companyId ?? 'none', projectId),
    queryFn: () => alertsApi.incidents(companyId as string, projectId),
    enabled: !!companyId,
    staleTime: STALE.list,
  });
  // An app that never went down has no section, as on the web.
  if (!data || data.incidents.length === 0) return null;

  return (
    <View className="gap-3">
      <Heading>Crashes and outages</Heading>
      <Text className="text-base text-muted-foreground">
        The last times this app went down or kept crashing.
      </Text>
      <View className="border border-border bg-card">
        {data.incidents.map((i, n) => {
          const open = i.status === 'open';
          const ended =
            i.resolution === 'recovered'
              ? `Working again ${relativeTime(i.resolvedAt)}`
              : i.resolution === 'stopped'
                ? 'Stopped'
                : i.resolution === 'notice'
                  ? null
                  : 'Ended';
          return (
            <View key={i.id} className={`gap-1 p-3 ${n === 0 ? '' : 'border-t border-border'}`}>
              <View className="flex-row flex-wrap items-center gap-x-3">
                <Text className="text-base font-semibold text-foreground">
                  {WHAT_HAPPENED[i.kind] ?? 'Went down'}
                </Text>
                <Text className="text-sm text-muted-foreground">{relativeTime(i.openedAt)}</Text>
              </View>
              <Text className={`text-sm font-medium ${open ? 'text-warning' : 'text-success-ink'}`}>
                {open ? 'Happening now' : ended}
                {i.cause === 'platform' ? ' · Our side' : ''}
              </Text>
              {i.reason ? (
                <Text className="text-sm text-muted-foreground" numberOfLines={2}>
                  {i.reason}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}
