import { portalForRole, type Role } from '@shared/types/contracts';

export function homePathForRole(role: Role): string {
  return `/${portalForRole(role)}`;
}

/**
 * Resolve where to go after login. Only same-origin relative paths are honoured
 * (prevents open redirects) and only if they belong to the user's portal.
 */
export function postLoginPath(role: Role, redirect: string | null): string {
  const home = homePathForRole(role);
  if (!redirect?.startsWith('/') || redirect.startsWith('//') || redirect.includes('\\'))
    return home;
  return redirect === home || redirect.startsWith(`${home}/`) ? redirect : home;
}
