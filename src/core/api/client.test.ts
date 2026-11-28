import { errorFromResponse, isRefused, isUnreachable, HnsError } from './errors';
import { timeoutFor } from './timeouts';

describe('timeoutFor', () => {
  it('gives reads 5s and changes 10s, as the web proxy does', () => {
    expect(timeoutFor('GET', '/companies/1/projects')).toBe(5_000);
    expect(timeoutFor('POST', '/auth/switch-company')).toBe(10_000);
  });

  it('gives a restore from the Trash 45s', () => {
    expect(timeoutFor('POST', '/companies/1/projects/9/restore')).toBe(45_000);
  });
});

describe('errorFromResponse', () => {
  it('uses the API’s own words, code and details', () => {
    const e = errorFromResponse(409, { error: 'Already there', code: 'DUP', details: [] });
    expect(e).toBeInstanceOf(HnsError);
    expect(e.message).toBe('Already there');
    expect(e.status).toBe(409);
    expect(e.code).toBe('DUP');
  });

  it('falls back to plain words for the status', () => {
    expect(errorFromResponse(403, null).message).toBe('You don’t have permission to do that.');
    expect(errorFromResponse(500, 'oops').message).toBe('Something went wrong. Please try again.');
  });

  it('tells a refusal from no answer', () => {
    expect(isRefused(errorFromResponse(401, null))).toBe(true);
    expect(isRefused(errorFromResponse(500, null))).toBe(false);
    expect(isUnreachable(new HnsError('x', 502, undefined, 'unreachable'))).toBe(true);
    expect(isUnreachable(errorFromResponse(502, null))).toBe(false);
  });
});
