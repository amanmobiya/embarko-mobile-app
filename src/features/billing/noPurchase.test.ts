import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

/**
 * The app shows a plan and never sells one (build guide, Module 9): no pay
 * button, no payment link, and no call that changes a plan or adds a card.
 * This reads the app's own code so that a later change can't add one by
 * accident.
 */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const SRC = join(__dirname, '..', '..');
// The web panel's own types and prompt text are copied as they are.
const files = sourceFiles(SRC).filter((f) => !f.includes(`${join('src', 'shared')}`));

describe('no purchase flow in the app', () => {
  it('calls none of the API’s payment endpoints', () => {
    const payment =
      /billing\/(checkout-url|subscription|payment-methods|customer|coupons)|changePlan|checkoutUrl|applyCoupon|removePaymentMethod/;
    const hits = files.filter((f) => payment.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });

  it('opens nothing from the Billing screen', () => {
    const billing = readFileSync(join(SRC, 'app', 'billing.tsx'), 'utf8');
    expect(billing).not.toMatch(/WebBrowser|Linking|openURL|onPress|Pressable|Button/);
    expect(billing).toContain('Manage your plan on the website.');
  });

  it('links to no pricing or billing page on the website', () => {
    const link = /embarko\.ai\/(pricing|app\/billing)/;
    const hits = files.filter((f) => link.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
