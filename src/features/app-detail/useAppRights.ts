import type { Project } from '@/shared/types';

import { useAppCan } from './hooks';
import type { PreviewRow } from './previews';

/**
 * What this person may do to an app and its previews, worked out once from
 * the permissions the API sent (after the web panel's AppHeader).
 */
export function useAppRights(p: Project, shown: PreviewRow | null) {
  const can = useAppCan(p.id);
  const writable = !p.trashedAt;
  const canDeploy = writable && can('app.deploy');
  // Can contribute or more, with previews on for this app: may start one.
  const canPreview = writable && can('app.edit') && p.previewsEnabled !== false;
  return {
    canDeploy,
    canPreview,
    // Only previews: their change goes to a preview, someone else puts it live.
    contributor: canPreview && !canDeploy,
    looksAfter: can('app.logs'),
    canDelete: writable && can('app.delete'),
    // The maker of a live preview who can't put it live asks someone who can.
    canAsk: !!shown && !canDeploy && writable && shown.mine && shown.status === 'live',
  };
}
