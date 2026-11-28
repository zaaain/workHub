import { type ReactNode } from 'react';

import { useHasPermission } from '@/hooks/useAuth';
import type { Permission } from '@/types/contracts';

interface CanProps {
  /** One permission, or several (see `mode`). */
  permission: Permission | readonly Permission[];
  mode?: 'all' | 'any';
  children: ReactNode;
  /** Rendered when not allowed. Defaults to nothing. */
  fallback?: ReactNode;
}

/**
 * Hide or replace UI the user isn't allowed to use, e.g.
 * `<Can permission="users:write"><Button>Invite</Button></Can>`.
 * UI-only convenience: the API must still enforce permissions.
 */
export function Can({ permission, mode = 'all', children, fallback = null }: CanProps) {
  const allowed = useHasPermission(permission, mode);
  return <>{allowed ? children : fallback}</>;
}
