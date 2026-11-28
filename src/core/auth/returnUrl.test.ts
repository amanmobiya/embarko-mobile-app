import { isSignInReturn, parseSignInReturn } from './returnUrl';

describe('parseSignInReturn', () => {
  it('reads the token from the query', () => {
    expect(parseSignInReturn('embarko://auth?token=abc123')).toEqual({
      kind: 'token',
      token: 'abc123',
    });
  });

  it('reads it under the other names the web accepts, and after a #', () => {
    expect(parseSignInReturn('embarko://auth?proxy_auth_token=a%2Bb')).toEqual({
      kind: 'token',
      token: 'a+b',
    });
    expect(parseSignInReturn('embarko-dev://auth#access_token=xyz')).toEqual({
      kind: 'token',
      token: 'xyz',
    });
  });

  it('reports an error code', () => {
    expect(parseSignInReturn('embarko://auth?auth_error=invalid_token')).toEqual({
      kind: 'error',
      code: 'invalid_token',
    });
  });

  it('is none when there is nothing to read', () => {
    expect(parseSignInReturn('embarko://auth')).toEqual({ kind: 'none' });
  });
});

describe('isSignInReturn', () => {
  it('matches only the auth address', () => {
    expect(isSignInReturn('embarko://auth?token=a')).toBe(true);
    expect(isSignInReturn('embarko-dev://auth')).toBe(true);
    expect(isSignInReturn('/auth?token=a')).toBe(true);
    expect(isSignInReturn('embarko://authors')).toBe(false);
    expect(isSignInReturn('https://embarko.ai/app/projects/1')).toBe(false);
  });
});
