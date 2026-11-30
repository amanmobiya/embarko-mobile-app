import { finalizeSlug, isReserved, isValidSlug, slugFromName } from '@/shared/showcaseAddress';
import { showcaseListPrompt } from '@/shared/showcasePrompt';

import { appCount, listingUrl, pageUrl } from './share';

jest.mock('expo-clipboard', () => ({}));
jest.mock('sonner-native', () => ({ toast: {} }));

describe('a showcase page’s address', () => {
  it('makes itself from the name', () => {
    expect(slugFromName('Indore AI Hack Day')).toBe('indore-ai-hack-day');
    expect(slugFromName('Café  Demo!')).toBe('cafe-demo');
  });

  it('has no dash at either end once saved', () => {
    expect(finalizeSlug('-my--event-')).toBe('my-event');
  });

  it('knows a usable address from one that is too short or reserved', () => {
    expect(isValidSlug('demo-day')).toBe(true);
    expect(isValidSlug('ab')).toBe(false);
    expect(isReserved('app')).toBe(true);
    expect(isReserved('demo-day')).toBe(false);
  });
});

describe('showcase links and words', () => {
  it('points an event page at its own address and the gallery at /showcase', () => {
    expect(pageUrl({ slug: 'demo-day', type: 'event' })).toBe(
      'https://embarko.ai/showcase/demo-day',
    );
    expect(pageUrl({ slug: 'acme', type: 'public' })).toBe('https://embarko.ai/showcase');
    expect(listingUrl('my-app')).toBe('https://embarko.ai/showcase/app/my-app');
  });

  it('counts apps in words', () => {
    expect(appCount(0)).toBe('No apps yet');
    expect(appCount(1)).toBe('1 app');
    expect(appCount(12)).toBe('12 apps');
  });

  it('names the app and adds the code only when asked', () => {
    const page = { slug: 'demo-day', title: 'Demo Day', type: 'event' as const };
    const withCode = showcaseListPrompt(page, 'my-app', 'ABC123');
    expect(withCode).toContain('my Embarko app "my-app"');
    expect(withCode).toContain('Use code "ABC123"');
    expect(showcaseListPrompt(page, 'my-app', null)).not.toContain('Use code');
  });
});
