import { randomString } from './random';

// Hoisted above the import by jest.
jest.mock('expo-crypto', () => ({
  getRandomBytes: (n: number) =>
    new Uint8Array(jest.requireActual<typeof import('node:crypto')>('node:crypto').randomBytes(n)),
}));

describe('randomString', () => {
  it('is letters and digits of the asked length', () => {
    expect(randomString(32)).toMatch(/^[A-Za-z0-9]{32}$/);
  });

  it('never repeats', () => {
    expect(randomString(32)).not.toBe(randomString(32));
  });
});
