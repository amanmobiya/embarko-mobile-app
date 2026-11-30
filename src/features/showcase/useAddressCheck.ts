import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { showcaseApi } from '@/core/api/endpoints';
import { HnsError } from '@/core/api/errors';
import { finalizeSlug, isReserved, isValidSlug, SLUG_MIN } from '@/shared/showcaseAddress';

export type AddressState =
  'empty' | 'short' | 'invalid' | 'reserved' | 'checking' | 'taken' | 'free' | 'unknown';

/** Wait until typing stops before asking, so each letter isn't a request. */
const SETTLE_MS = 400;

/**
 * Whether a showcase page's address can be used. The shape is checked on the
 * phone at once; whether someone already has it is one read, asked only once
 * typing has stopped. A page that isn't found means the address is free.
 */
export function useAddressCheck(raw: string): { slug: string; state: AddressState } {
  const slug = finalizeSlug(raw);
  const [settled, setSettled] = useState(slug);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(slug), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [slug]);

  const shape: AddressState | null = !slug
    ? 'empty'
    : slug.length < SLUG_MIN
      ? 'short'
      : !isValidSlug(slug)
        ? 'invalid'
        : isReserved(slug)
          ? 'reserved'
          : null;

  const lookup = useQuery({
    queryKey: ['showcase-address', settled],
    queryFn: async () => {
      try {
        await showcaseApi.lookupPage(settled);
        return 'taken' as const;
      } catch (e) {
        if (e instanceof HnsError && e.status === 404) return 'free' as const;
        throw e;
      }
    },
    enabled: shape === null && settled === slug,
    staleTime: 30_000,
    gcTime: 60_000,
    retry: false,
  });

  if (shape) return { slug, state: shape };
  if (settled !== slug || lookup.isPending) return { slug, state: 'checking' };
  // The check itself failed: say so, and let them try. The API has the last word.
  if (lookup.isError) return { slug, state: 'unknown' };
  return { slug, state: lookup.data };
}

/** The line under the address field. */
export function addressHelp(
  state: AddressState,
  fromName: boolean,
): { text: string; bad: boolean } {
  switch (state) {
    case 'reserved':
      return { text: 'That address is part of Embarko. Try another.', bad: true };
    case 'taken':
      return { text: 'Someone already uses this address. Try another.', bad: true };
    case 'invalid':
      return { text: 'Type an address using a–z, 0–9 and dashes.', bad: true };
    case 'short':
      return { text: 'Use at least 3 letters or numbers.', bad: true };
    case 'unknown':
      return { text: 'Couldn’t check the address. You can still create the page.', bad: false };
    case 'checking':
      return { text: 'Checking…', bad: false };
    case 'free':
      return { text: 'Available', bad: false };
    default:
      return {
        text: fromName
          ? 'Made from the name. Change it if you like.'
          : 'Letters, numbers and dashes.',
        bad: false,
      };
  }
}
