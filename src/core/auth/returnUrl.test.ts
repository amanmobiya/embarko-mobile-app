import { isSignInReturn, parseSignInReturn, signInPageUrl } from './returnUrl';

describe('parseSignInReturn', () => {
  it('reads the token from the query', () => {
    expect(parseSignInReturn('embarko://auth?token=abc123')).toEqual({
      kind: 'token',
      token: 'abc123',
      state: null,
    });
  });

  it('reads it under the other names the web accepts, and after a #', () => {
    expect(parseSignInReturn('embarko://auth?proxy_auth_token=a%2Bb')).toEqual({
      kind: 'token',
      token: 'a+b',
      state: null,
    });
    expect(parseSignInReturn('embarko-dev://auth#access_token=xyz')).toEqual({
      kind: 'token',
      token: 'xyz',
      state: null,
    });
  });

  it('reads the token and state from the website', () => {
    expect(parseSignInReturn('embarko://auth?state=s1&token=t%2B1')).toEqual({
      kind: 'token',
      token: 't+1',
      state: 's1',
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

describe('signInPageUrl', () => {
  it('adds the return address and state', () => {
    const url = new URL(
      signInPageUrl('https://embarko.ai/connector/login', 'embarko://auth', 'st'),
    );
    expect(url.origin + url.pathname).toBe('https://embarko.ai/connector/login');
    expect(url.searchParams.get('redirect_uri')).toBe('embarko://auth');
    expect(url.searchParams.get('state')).toBe('st');
  });

  it('keeps a query the base already has', () => {
    expect(signInPageUrl('https://x.test/l?a=1', 'embarko://auth', 's')).toMatch(
      /^https:\/\/x\.test\/l\?a=1&redirect_uri=/,
    );
  });
});
