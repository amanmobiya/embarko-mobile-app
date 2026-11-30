import * as Clipboard from 'expo-clipboard';
import { toast } from 'sonner-native';

import { SITE } from '@/shared/site';
import type { ShowcaseType } from '@/shared/types';

/** A showcase page's public address. The Embarko Showcase itself has no slug in it. */
export const pageUrl = (page: { slug: string; type: ShowcaseType }) =>
  page.type === 'event' ? `${SITE}/showcase/${page.slug}` : `${SITE}/showcase`;

/** One listed app's own public page. */
export const listingUrl = (slug: string) => `${SITE}/showcase/app/${slug}`;

export const copyText = (text: string, done: string) =>
  Clipboard.setStringAsync(text).then(
    () => toast.success(done),
    () => toast.error('Couldn’t copy. Try again.'),
  );

/** "No apps yet", "1 app", "12 apps". */
export function appCount(n: number): string {
  if (n === 0) return 'No apps yet';
  return n === 1 ? '1 app' : `${n} apps`;
}
