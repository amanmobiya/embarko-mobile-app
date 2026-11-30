import { createElement, type ComponentType } from 'react';

import {
  Bot,
  Brain,
  Database,
  FileText,
  Globe,
  KeyRound,
  Link2,
  MessageCircle,
  Plug,
  ScanSearch,
  Server,
  Timer,
  Users,
  Workflow,
  Wrench,
} from '@/core/ui/icons';

type Icon = ComponentType<{ size?: number; color?: string }>;

/** One picture per capability, the same as on the web panel's cards. */
export const CAPABILITY_ICONS: Record<string, Icon> = {
  address: Globe,
  database: Database,
  files: FileText,
  members: Users,
  schedules: Timer,
  'self-repair': Wrench,
  secrets: KeyRound,
  'connect-apps': Plug,
  ai: Bot,
  'ai-memory': Brain,
  automations: Workflow,
  messages: MessageCircle,
  'own-database': Server,
  'use-from-ai': Link2,
  'web-reading': ScanSearch,
};

/** A capability's picture, by its id. */
export function CapabilityIcon({ id, size, color }: { id: string; size?: number; color?: string }) {
  return createElement(CAPABILITY_ICONS[id] ?? Plug, { size, color });
}
