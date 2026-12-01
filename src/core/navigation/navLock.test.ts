import { NAV_LOCK_MS, navigateOnce, resetNavLock } from './navLock';

const nextTap = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('navigateOnce', () => {
  let now = 1_000;
  beforeEach(() => {
    resetNavLock();
    now = 1_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
  });
  afterEach(() => jest.restoreAllMocks());

  it('opens a screen once when tapped twice quickly', async () => {
    const push = jest.fn();
    navigateOnce(push);
    await nextTap();
    now += 100;
    navigateOnce(push);
    expect(push).toHaveBeenCalledTimes(1);
  });

  it('lets the next tap through once the lock has passed', async () => {
    const push = jest.fn();
    navigateOnce(push);
    await nextTap();
    now += NAV_LOCK_MS;
    navigateOnce(push);
    expect(push).toHaveBeenCalledTimes(2);
  });

  it('lets back-then-push in one tap through', () => {
    const back = jest.fn();
    const push = jest.fn();
    navigateOnce(back);
    navigateOnce(push);
    expect(back).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledTimes(1);
  });

  it('blocks a quick tap on a different button too', async () => {
    const first = jest.fn();
    const second = jest.fn();
    navigateOnce(first);
    await nextTap();
    now += 50;
    navigateOnce(second);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });
});
