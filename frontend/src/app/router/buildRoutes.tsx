import { Outlet, type RouteObject } from 'react-router';

import { NotFoundPage } from '@shared/errors/NotFoundPage';
import { RouteErrorPage } from '@shared/errors/RouteErrorPage';
import {
  isModuleActive,
  PORTAL_ROLES,
  portalForRole,
  type ModuleKey,
  type Permission,
  type Portal,
  type Role,
  type UserDto,
} from '@shared/types/contracts';
import type { NavItem, NavLabelKey, RouteManifest } from '@shared/types/routes';

import { ModuleGuard } from './guards/ModuleGuard';
import { PermissionGuard } from './guards/PermissionGuard';
import { ProtectedRoute } from './guards/ProtectedRoute';
import { RoleGuard } from './guards/RoleGuard';
import { ALL_MANIFESTS, PORTAL_DEFINITIONS, type PortalDefinition } from './manifests';

export type EntryAccess = 'allowed' | 'forbidden-role' | 'forbidden-permission' | 'upgrade';
export type RouteAccess = EntryAccess | 'forbidden-portal';

/** Attached to every generated route as `handle` (used by tests, breadcrumbs, page titles). */
export interface RouteHandle {
  access: RouteAccess;
  fullPath: string;
  label?: NavLabelKey;
  module?: ModuleKey;
}

interface AccessContext {
  role: Role | null;
  permissions: readonly Permission[];
  enabledModules: readonly ModuleKey[];
}

export interface BuiltRoutes {
  /** Portal subtrees (`/admin`, `/app`, `/me`). Public routes are added by the app router. */
  routes: RouteObject[];
  /** Sidebar/bottom-nav menu for the user's own portal, sorted by `nav.order`. */
  menu: NavItem[];
}

function joinPath(base: string, path: string): string {
  if (!path) return base;
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

export function evaluateAccess(entry: RouteManifest, ctx: AccessContext): EntryAccess {
  // Role first, so a forbidden user doesn't learn which modules the company pays for.
  if (entry.roles && (!ctx.role || !entry.roles.includes(ctx.role))) return 'forbidden-role';
  if (entry.module && !isModuleActive(entry.module, ctx.enabledModules)) return 'upgrade';
  if (entry.permission && !ctx.permissions.includes(entry.permission))
    return 'forbidden-permission';
  return 'allowed';
}

/** Route-level guards for allowed entries (defence in depth: state may change before a rebuild). */
function ManifestGuards({ entry }: { entry: RouteManifest }) {
  let node = <Outlet />;
  if (entry.permission)
    node = <PermissionGuard permission={entry.permission}>{node}</PermissionGuard>;
  if (entry.module) node = <ModuleGuard module={entry.module}>{node}</ModuleGuard>;
  if (entry.roles) node = <RoleGuard roles={entry.roles}>{node}</RoleGuard>;
  return node;
}

/** A disallowed route keeps only its guard, so the real page code is never reachable. */
function deniedElement(entry: RouteManifest, access: Exclude<EntryAccess, 'allowed'>) {
  switch (access) {
    case 'upgrade':
      return <ModuleGuard module={entry.module ?? 'team'} />;
    case 'forbidden-role':
      return <RoleGuard roles={entry.roles ?? []} />;
    case 'forbidden-permission':
      return <PermissionGuard permission={entry.permission ?? '__none__'} />;
  }
}

function lazyPage(entry: RouteManifest): RouteObject['lazy'] {
  return async () => {
    const mod = await entry.lazy();
    return { Component: mod.default };
  };
}

function buildEntry(
  entry: RouteManifest,
  ctx: AccessContext,
  parentPath: string,
): { routes: RouteObject[]; nav: NavItem | null } {
  const fullPath = joinPath(parentPath, entry.path);
  const access = evaluateAccess(entry, ctx);
  const base: RouteHandle = {
    access,
    fullPath,
    ...(entry.nav ? { label: entry.nav.label } : {}),
    ...(entry.module ? { module: entry.module } : {}),
  };

  if (access !== 'allowed') {
    const element = deniedElement(entry, access);
    const stub: RouteObject = entry.path
      ? { path: `${entry.path}/*`, element, handle: base }
      : { index: true, element, handle: base };
    return { routes: [stub], nav: null };
  }

  const childResults = (entry.children ?? []).map((child) => buildEntry(child, ctx, fullPath));
  const childRoutes = childResults.flatMap((r) => r.routes);

  const page: RouteObject = entry.path
    ? {
        path: entry.path,
        handle: base,
        children: [{ index: true, lazy: lazyPage(entry), handle: base }, ...childRoutes],
      }
    : { index: true, lazy: lazyPage(entry), handle: base };

  const hasGuards = Boolean(entry.roles ?? entry.module ?? entry.permission);
  const routes: RouteObject[] = hasGuards
    ? [{ element: <ManifestGuards entry={entry} />, children: [page] }]
    : [page];

  const nav: NavItem | null = entry.nav
    ? {
        id: fullPath,
        to: fullPath,
        label: entry.nav.label,
        icon: entry.nav.icon,
        order: entry.nav.order,
        primary: entry.nav.primary ?? false,
        ...(entry.module ? { module: entry.module } : {}),
        children: childResults
          .map((r) => r.nav)
          .filter((n): n is NavItem => n !== null)
          .sort((a, b) => a.order - b.order),
      }
    : null;

  return { routes, nav };
}

function buildPortal(
  def: PortalDefinition,
  manifests: readonly RouteManifest[],
  ctx: AccessContext,
  isOwnPortal: boolean,
) {
  const portalRoles = PORTAL_ROLES[def.portal];

  if (!isOwnPortal) {
    // Wrong portal for this role: the portal's pages don't exist for this user; every path is a 403.
    const route: RouteObject = {
      path: def.basePath,
      element: <ProtectedRoute />,
      errorElement: <RouteErrorPage />,
      children: [
        {
          path: '*',
          element: <RoleGuard roles={portalRoles} />,
          handle: { access: 'forbidden-portal', fullPath: def.basePath } satisfies RouteHandle,
        },
      ],
    };
    return { route, menu: [] as NavItem[] };
  }

  const results = manifests
    .filter((m) => m.portal === def.portal)
    .map((m) => buildEntry(m, ctx, def.basePath));

  const route: RouteObject = {
    path: def.basePath,
    element: <ProtectedRoute />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <RoleGuard roles={portalRoles} />,
        children: [
          {
            lazy: async () => ({ Component: (await def.layout()).default }),
            errorElement: <RouteErrorPage />,
            children: [
              ...results.flatMap((r) => r.routes),
              { path: '*', element: <NotFoundPage homeHref={def.basePath} /> },
            ],
          },
        ],
      },
    ],
  };
  const menu = results
    .map((r) => r.nav)
    .filter((n): n is NavItem => n !== null)
    .sort((a, b) => a.order - b.order);
  return { route, menu };
}

/**
 * Derive the router tree AND the navigation menu from the same manifests.
 * Routes the user may not use never get their page code wired in: they resolve to the
 * guard that denies them (403 / Upgrade), and they never appear in the menu.
 */
export function buildRoutes(
  _user: UserDto | null,
  role: Role | null,
  permissions: readonly Permission[],
  enabledModules: readonly ModuleKey[],
  manifests: readonly RouteManifest[] = ALL_MANIFESTS,
): BuiltRoutes {
  const ctx: AccessContext = { role, permissions, enabledModules };
  const ownPortal: Portal | null = role ? portalForRole(role) : null;
  const routes: RouteObject[] = [];
  let menu: NavItem[] = [];
  for (const def of PORTAL_DEFINITIONS) {
    const built = buildPortal(def, manifests, ctx, def.portal === ownPortal);
    routes.push(built.route);
    if (def.portal === ownPortal) menu = built.menu;
  }
  return { routes, menu };
}
