import { trimBase } from './env';

describe('trimBase', () => {
  it('removes trailing slashes so paths can start with "/"', () => {
    expect(trimBase('https://ship.embarko.ai/api/')).toBe('https://ship.embarko.ai/api');
    expect(trimBase('https://ship.embarko.ai/api//')).toBe('https://ship.embarko.ai/api');
  });

  it('leaves a clean base as it is', () => {
    expect(trimBase(' https://ship.embarko.ai/api ')).toBe('https://ship.embarko.ai/api');
  });
});
