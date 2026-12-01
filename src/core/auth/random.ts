import * as Crypto from 'expo-crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** Random letters and digits from the phone's secure random source. */
export function randomString(length: number): string {
  const bytes = Crypto.getRandomBytes(length);
  let out = '';
  // 62 letters: 248 is the largest multiple below 256, so no letter is favoured.
  for (const b of bytes) if (b < 248) out += ALPHABET[b % 62];
  return out.length >= length ? out.slice(0, length) : out + randomString(length - out.length);
}
