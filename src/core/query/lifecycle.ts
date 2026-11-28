import NetInfo from '@react-native-community/netinfo';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { AppState } from 'react-native';

import { useSession } from '@/core/auth/session';

import { keys } from './keys';
import { queryClient } from './queryClient';

/**
 * Ties the cache to the phone and to the session. Called once at start-up.
 *
 * - Back to the front: stale reads refresh. In the background: nothing runs,
 *   polling included.
 * - Network back: reads that failed while offline run again.
 * - Workspace switched: the old workspace's answers are dropped.
 * - Signed out: everything is dropped.
 */
let started = false;

export function startQueryLifecycle(): void {
  if (started) return;
  started = true;

  focusManager.setFocused(AppState.currentState === 'active');
  AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));

  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
  );

  useSession.subscribe((now, before) => {
    if (now.status === 'anon' && before.status !== 'anon') {
      queryClient.clear();
      return;
    }
    const left = before.activeCompanyId;
    if (left && left !== now.activeCompanyId) {
      queryClient.removeQueries({ queryKey: keys.workspace(left) });
    }
  });
}
