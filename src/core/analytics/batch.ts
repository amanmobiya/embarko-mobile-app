/**
 * The shape PostHog's capture API takes: a batch of events, each with who did
 * it and when. Kept apart from the sending so it can be tested by itself.
 */
export type QueuedEvent = {
  event: string;
  properties: Record<string, unknown>;
  timestamp: string;
};

export type Identity = {
  /** The person's id once known, else a random id made on this phone. */
  distinctId: string;
  /** The workspace the events belong to, when one is open. */
  workspaceId: string | null;
};

export function buildEvent(
  event: string,
  props: Record<string, unknown> | undefined,
  who: Identity,
  base: Record<string, unknown>,
  now = new Date(),
): QueuedEvent {
  return {
    event,
    properties: {
      ...base,
      ...props,
      distinct_id: who.distinctId,
      ...(who.workspaceId ? { $groups: { workspace: who.workspaceId } } : {}),
    },
    timestamp: now.toISOString(),
  };
}

export function buildBatch(apiKey: string, events: QueuedEvent[]) {
  return { api_key: apiKey, batch: events };
}

/** A random id for a phone nobody has signed in on yet. Not a secret. */
export function randomId(): string {
  let out = '';
  for (let i = 0; i < 32; i += 1) out += Math.floor(Math.random() * 16).toString(16);
  return out;
}
