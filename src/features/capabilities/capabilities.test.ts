import { CAPABILITIES, CAPABILITY_GROUPS, capabilityPrompt } from '@/shared/capabilities';

import { CAPABILITY_ICONS } from './icons';

jest.mock('@/core/ui/icons', () => new Proxy({}, { get: (_, name) => String(name) }));

describe('capabilities', () => {
  it('has the two groups, each with something in it', () => {
    expect(CAPABILITY_GROUPS.map((g) => g.id)).toEqual(['included', 'payg']);
    for (const g of CAPABILITY_GROUPS) {
      expect(CAPABILITIES.some((c) => c.group === g.id)).toBe(true);
    }
  });

  it('gives every capability its own picture and at least one sentence', () => {
    for (const cap of CAPABILITIES) {
      expect(CAPABILITY_ICONS[cap.id]).toBeDefined();
      expect(cap.asks.length).toBeGreaterThan(0);
    }
  });

  it('never names the engine on a card', () => {
    for (const cap of CAPABILITIES) {
      expect(`${cap.name} ${cap.line}`).not.toMatch(/viasocket|integrations/i);
    }
  });

  it('copies the member’s sentence, then where the AI learns how', () => {
    const cap = CAPABILITIES[0];
    expect(capabilityPrompt(cap)).toBe(
      `${cap.asks[0]}\n\nMy app is on Embarko. Read https://embarko.ai/docs/${cap.topic}.md and follow it.`,
    );
    expect(capabilityPrompt(cap, cap.asks[1])).toContain(cap.asks[1]);
  });
});
