import { relativeTime } from '@/shared/format';
import type { Preview } from '@/shared/types';

/** One short line on where a preview stands. */
export function previewState(r: Pick<Preview, 'status' | 'shippedAt' | 'review'>): {
  text: string;
  attention: boolean;
} {
  if (r.status === 'deploying') return { text: 'being updated', attention: false };
  if (r.status === 'failed') return { text: 'its first version didn’t work', attention: true };
  if (r.status === 'shipped') {
    return {
      text: `put live ${r.shippedAt ? relativeTime(r.shippedAt) : ''}`.trim(),
      attention: false,
    };
  }
  if (r.review?.status === 'ready') return { text: 'waiting for a look', attention: true };
  if (r.review?.status === 'not_yet') return { text: 'not yet', attention: false };
  return { text: 'ready to look at', attention: false };
}
