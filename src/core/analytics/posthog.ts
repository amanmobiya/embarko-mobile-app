import { AppState, Platform } from 'react-native';
import { createMMKV } from 'react-native-mmkv';

import { env } from '@/core/config/env';

import { buildBatch, buildEvent, randomId, type QueuedEvent } from './batch';

/**
 * Analytics, in the same PostHog project as the web panel and with the same
 * event names (hostnsoft app/lib/posthog.ts), so web and mobile read as one
 * funnel. Every event carries `platform`.
 *
 * A small client of its own, not PostHog's library: the library added about
 * 0.8 MB to the app for session replay, surveys and feature flags the app
 * does not use. This sends named events in batches and nothing else.
 *
 * - Off in development unless a key is set, as on the web, so a developer's
 *   taps are never counted as a member's.
 * - Sent in the background, a batch at a time: never on the path of a tap.
 * - Kept in memory only. Events not yet sent when the app is closed are lost,
 *   which is the right price for never slowing a screen down.
 * - Never a token, a secret value or a prompt's text.
 */
const WEB_KEY = 'phc_oVkasQm68yNyDXj6qLZCHGRqAGRAkYKF7FtGviJdTzkW';
const WEB_HOST = 'https://us.i.posthog.com';

const key = env.posthogKey ?? (__DEV__ ? '' : WEB_KEY);
const host = env.posthogHost ?? WEB_HOST;

const FLUSH_MS = 15_000;
const FLUSH_AT = 20;
const MAX_QUEUED = 200;

const store = createMMKV({ id: 'embarko-analytics' });
const base = { platform: Platform.OS, $lib: 'embarko-mobile' };

let anonId = store.getString('anon') ?? '';
if (key && !anonId) {
  anonId = randomId();
  store.set('anon', anonId);
}
let userId: string | null = null;
let workspaceId: string | null = null;
let queue: QueuedEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function flush(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!key || queue.length === 0) return;
  const sending = queue;
  queue = [];
  fetch(`${host}/batch/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildBatch(key, sending)),
  }).catch(() => {
    // Offline or blocked: keep them for the next try, up to a cap.
    queue = [...sending, ...queue].slice(-MAX_QUEUED);
  });
}

function add(event: string, props?: Record<string, unknown>): void {
  if (!key) return;
  queue.push(buildEvent(event, props, { distinctId: userId ?? anonId, workspaceId }, base));
  if (queue.length >= FLUSH_AT) flush();
  else if (!timer) timer = setTimeout(flush, FLUSH_MS);
}

// Leaving the app is the last chance to send what is waiting.
if (key) {
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') flush();
  });
}

/** One named event. The names are the web panel's: add to both together. */
export function capture(event: string, props?: Record<string, string | number | boolean | null>) {
  add(event, props);
}

/** A screen was opened. Called from one place, on every route change. */
export function screen(path: string) {
  add('$screen', { $screen_name: path });
}

/** After /auth/me has said who this is: what this phone did before is theirs. */
export function identify(id: string) {
  if (userId === id) return;
  userId = id;
  add('$identify', { $anon_distinct_id: anonId });
}

/** The workspace the events belong to. */
export function group(id: string) {
  workspaceId = id;
}

/** On sign-out: the next person on this phone is someone else. */
export function resetAnalytics() {
  flush();
  userId = null;
  workspaceId = null;
  if (key) {
    anonId = randomId();
    store.set('anon', anonId);
  }
}
