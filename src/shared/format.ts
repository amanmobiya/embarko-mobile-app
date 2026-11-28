/**
 * Copied from the web panel: hostnsoft app/lib/format.ts (commit 74cb371).
 * Change it there first, then copy the file again; do not edit it here.
 */

// Small display helpers used across the console.

export function relativeTime(iso: string | null): string {
  if (!iso) return "—";
  const then = new Date(iso).getTime();
  const now = Date.now();
  const s = Math.round((now - then) / 1000);
  if (s < 0) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/** "in 4m", "in 3h", "in 2d" — for a time that hasn't come yet (a job's next
 *  run). A time already passed reads "any moment": the runner is about to
 *  pick it up. */
export function untilTime(iso: string | null): string {
  if (!iso) return "—";
  const s = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  if (s <= 0) return "any moment";
  if (s < 60) return `in ${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `in ${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `in ${h}h`;
  const d = Math.round(h / 24);
  if (d < 30) return `in ${d}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function formatBytes(bytes: number | null): string {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v < 10 ? 1 : 0)} ${units[i]}`;
}

export const STATUS_LABEL: Record<string, string> = {
  // deployment statuses (hostnsoft-api)
  success: "Success",
  failed: "Failed",
  in_progress: "In progress",
  /* Project health is deliberately absent. It has its own vocabulary in
     HealthPill — Running / Not online / Needs attention — because a reader cannot
     act differently on "crashed" than on "stopped". Naming the states twice is
     what let the app card and the app's own page disagree about
     the very same value. */
  // membership status
  active: "Active",
  invited: "Invited",
  // token status (UI-derived)
  revoked: "Revoked",
  // custom domain statuses
  pending_dns: "Pending DNS",
};

// Maps a status to a semantic tone used by the status pill styles.
export function statusTone(status: string): "ok" | "warn" | "err" | "muted" {
  switch (status) {
    case "success":
    case "active":
      return "ok";
    case "in_progress":
    case "invited":
    case "pending_dns":
      return "warn";
    case "failed":
    case "revoked":
      return "err";
    // Anything unrecognised stays muted rather than guessing a tone.
    default:
      return "muted";
  }
}

// Absolute date, e.g. "Aug 27, 2026".
export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

// Calendar date as stored, ignoring the viewer's timezone. For dates that
// mean "that day" (a coupon valid through Oct 31, stored as 23:59:59Z) —
// formatDate would roll it into Nov 1 for anyone east of UTC.
export function formatDateUTC(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

// Absolute date with clock time, e.g. "27 Aug 2026, 14:05". For timestamps
// where the hour matters — "yesterday" is no use when you want to know whether
// a change landed before or after something else.
export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Money from minor units, e.g. formatMoney(1500, "USD") → "$15".
// Whole amounts drop the decimals; anything else keeps two.
export function formatMoney(cents: number, currency: string): string {
  const amount = cents / 100;
  const whole = Number.isInteger(amount);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(whole ? 0 : 2)} ${currency}`;
  }
}

// Lago plan interval → "/month" style suffix.
export function intervalSuffix(interval: string): string {
  switch (interval) {
    case "monthly":
      return "/month";
    case "yearly":
      return "/year";
    case "weekly":
      return "/week";
    case "quarterly":
      return "/quarter";
    default:
      return interval ? `/${interval}` : "";
  }
}
