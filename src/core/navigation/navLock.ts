/**
 * One lock for every screen change, so a double tap opens a screen once.
 *
 * A push takes about 300 ms to animate, and the screen underneath can still
 * be tapped in that time. Without this, two quick taps put the same screen on
 * the stack twice and Back has to be pressed twice to leave it.
 *
 * The lock is shared by the whole app, so a quick tap on two different
 * buttons also opens only the first. Calls made in the same tap as the one
 * that took the lock still go through, so `router.back(); router.push(...)`
 * in one handler works.
 */
export const NAV_LOCK_MS = 500;

let lockedUntil = 0;
let sameTap = false;

/** Runs `fn` unless another screen change started less than NAV_LOCK_MS ago. */
export function navigateOnce(fn: () => void): boolean {
  if (!sameTap && Date.now() < lockedUntil) return false;
  lockedUntil = Date.now() + NAV_LOCK_MS;
  if (!sameTap) {
    // Each tap is its own task; microtasks run before the next one, so this
    // marks the end of the current tap.
    sameTap = true;
    queueMicrotask(() => {
      sameTap = false;
    });
  }
  fn();
  return true;
}

/** For tests only. */
export function resetNavLock() {
  lockedUntil = 0;
  sameTap = false;
}
