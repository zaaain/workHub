import { Users } from 'lucide-react';

import type { RouteManifest } from '@/types/routes';
import { sessionFor } from '@tests/utils';

import { buildRoutes, type RouteAccess, type RouteHandle } from './buildRoutes';

import type { RouteObject } from 'react-router';

interface FlatRoute {
  fullPath: string;
  access: RouteAccess;
  hasPage: boolean;
}

/** Flatten the generated tree into the routes that carry a manifest handle. */
function flatten(routes: RouteObject[]): FlatRoute[] {
  const out = new Map<string, FlatRoute>();
  const walk = (list: RouteObject[]) => {
    for (const r of list) {
      const h = r.handle as RouteHandle | undefined;
      if (h) {
        const prev = out.get(h.fullPath);
        out.set(h.fullPath, {
          fullPath: h.fullPath,
          access: h.access,
          hasPage: Boolean(prev?.hasPage) || typeof r.lazy === 'function',
        });
      }
      if (r.children) walk(r.children);
    }
  };
  walk(routes);
  return [...out.values()];
}

/** Full paths of routes declared with `nav` (they carry a menu label in their handle). */
function navPaths(routes: RouteObject[]): string[] {
  return routes.flatMap((r) => {
    const h = r.handle as RouteHandle | undefined;
    return [...(h?.label ? [h.fullPath] : []), ...navPaths(r.children ?? [])];
  });
}

function build(email: string) {
  const s = sessionFor(email);
  return buildRoutes(s.user, s.role, s.permissions, s.company?.enabledModules ?? []);
}

const byPath = (flat: FlatRoute[], path: string) => flat.find((r) => r.fullPath === path);

describe('buildRoutes', () => {
  it('builds one root per portal', () => {
    const { routes } = build('employee@acme.test');
    expect(routes.map((r) => r.path)).toEqual(['/admin', '/app', '/me']);
    expect(routes.every((r) => r.errorElement)).toBe(true);
  });

  it('employee: only /me pages exist; /app and /admin resolve to a 403 guard', () => {
    const { routes, menu } = build('employee@acme.test');
    const flat = flatten(routes);
    expect(flat.filter((r) => r.fullPath.startsWith('/app'))).toEqual([
      { fullPath: '/app', access: 'forbidden-portal', hasPage: false },
    ]);
    expect(flat.filter((r) => r.fullPath.startsWith('/admin'))).toEqual([
      { fullPath: '/admin', access: 'forbidden-portal', hasPage: false },
    ]);
    // Employee pages come from the module manifests (attendance, tasks, hr->leave/documents/report,
    // payroll->payslips, comms->chat) plus core pages (dashboard, profile), sorted by nav order.
    expect(menu.map((m) => m.to)).toEqual([
      '/me',
      '/me/attendance',
      '/me/tasks',
      '/me/leave',
      '/me/payslips',
      '/me/chat',
      '/me/documents',
      '/me/report',
      '/me/profile',
    ]);
    expect(byPath(flat, '/me/profile')).toMatchObject({ access: 'allowed', hasPage: true });
  });

  it('module dependencies: payroll switched on without attendance stays locked', () => {
    // Beta has payroll enabled but not attendance (payroll needs team + attendance).
    expect(sessionFor('admin@beta.test').company?.enabledModules).toContain('payroll');
    const { routes, menu } = build('admin@beta.test');
    expect(byPath(flatten(routes), '/app/payroll')?.access).toBe('upgrade');
    expect(menu.map((m) => m.to)).not.toContain('/app/payroll');
  });

  it('core is always active, even when not listed', () => {
    const page = () => Promise.resolve({ default: () => null });
    const { routes } = buildRoutes(
      null,
      'COMPANY_ADMIN',
      [],
      [],
      [{ path: 'core-page', portal: 'app', module: 'core', lazy: page }],
    );
    expect(byPath(flatten(routes), '/app/core-page')?.access).toBe('allowed');
  });

  it('company with fewer modules: disabled modules become Upgrade stubs and leave the menu', () => {
    const { routes, menu } = build('admin@beta.test');
    const flat = flatten(routes);
    for (const m of ['hr', 'attendance', 'payroll', 'comms', 'accounting'] as const) {
      expect(byPath(flat, `/app/${m}`)).toEqual({
        fullPath: `/app/${m}`,
        access: 'upgrade',
        hasPage: false,
      });
    }
    expect(byPath(flat, '/app/team')).toMatchObject({ access: 'allowed', hasPage: true });
    expect(menu.map((m) => m.to)).toEqual([
      '/app',
      '/app/team',
      '/app/tasks',
      '/app/profile',
      '/app/modules',
      '/app/settings',
    ]);
  });

  it('company with all modules: admin sees every module and settings', () => {
    const { menu } = build('admin@acme.test');
    expect(menu.map((m) => m.to)).toEqual([
      '/app',
      '/app/team',
      '/app/hr',
      '/app/attendance',
      '/app/payroll',
      '/app/tasks',
      '/app/comms',
      '/app/accounting',
      '/app/profile',
      '/app/modules',
      '/app/settings',
    ]);
    // Sub-pages are nested under their module in the menu.
    const children = (to: string) => menu.find((m) => m.to === to)?.children.map((c) => c.to);
    expect(children('/app/hr')).toEqual(['/app/hr/leave']);
    expect(children('/app/accounting')).toEqual([
      '/app/accounting/accounts',
      '/app/accounting/customers',
      '/app/accounting/suppliers',
      '/app/accounting/banks',
      '/app/accounting/vouchers',
      '/app/accounting/import',
      '/app/accounting/reports',
    ]);
  });

  it('HR manager: missing permission -> 403 stub, wrong role -> 403 stub, neither in the menu', () => {
    const { routes, menu } = build('hr@acme.test');
    const flat = flatten(routes);
    expect(byPath(flat, '/app/accounting')).toMatchObject({
      access: 'forbidden-permission',
      hasPage: false,
    });
    expect(byPath(flat, '/app/tasks')).toMatchObject({
      access: 'forbidden-permission',
      hasPage: false,
    });
    expect(byPath(flat, '/app/settings')).toMatchObject({
      access: 'forbidden-role',
      hasPage: false,
    });
    expect(menu.map((m) => m.to)).not.toContain('/app/accounting');
    expect(menu.map((m) => m.to)).not.toContain('/app/settings');
    expect(menu.map((m) => m.to)).toContain('/app/hr');
  });

  it('role restriction is checked before module, so plan details do not leak', () => {
    const manifest: RouteManifest[] = [
      {
        path: 'x',
        portal: 'app',
        roles: ['COMPANY_ADMIN'],
        module: 'payroll',
        lazy: () => Promise.resolve({ default: () => null }),
      },
    ];
    const { routes } = buildRoutes(null, 'TEAM_LEAD', [], [], manifest);
    expect(byPath(flatten(routes), '/app/x')?.access).toBe('forbidden-role');
  });

  it('platform roles: SUPPORT can read companies but not register one; SUPER_ADMIN can', () => {
    const support = flatten(build('support@workhub.test').routes);
    expect(byPath(support, '/admin/companies/:id')?.access).toBe('allowed');
    expect(byPath(support, '/admin/companies/new')?.access).toBe('forbidden-permission');
    const superAdmin = flatten(build('superadmin@workhub.test').routes);
    expect(byPath(superAdmin, '/admin/companies/new')?.access).toBe('allowed');
    expect(build('superadmin@workhub.test').menu.map((m) => m.to)).toEqual([
      '/admin',
      '/admin/companies',
      '/admin/catalog',
      '/admin/requests',
      '/admin/billing',
      '/admin/profile',
    ]);
  });

  it('unauthenticated: no page code anywhere and an empty menu', () => {
    const { routes, menu } = buildRoutes(null, null, [], []);
    expect(flatten(routes).every((r) => !r.hasPage)).toBe(true);
    expect(menu).toEqual([]);
  });

  it('every menu item points at an allowed route with a page, and every allowed nav route is in the menu', () => {
    for (const email of [
      'admin@acme.test',
      'hr@acme.test',
      'accounts@acme.test',
      'lead@acme.test',
      'employee@acme.test',
      'admin@beta.test',
      'superadmin@workhub.test',
      'support@workhub.test',
    ]) {
      const { routes, menu } = build(email);
      const allowed = flatten(routes).filter((r) => r.access === 'allowed');
      expect(allowed.every((r) => r.hasPage)).toBe(true);
      // Pages without `nav` (e.g. /admin/companies/:id) are reachable but not in the menu.
      const withNav = new Set(navPaths(routes));
      const all = (items: typeof menu): string[] =>
        items.flatMap((m) => [m.to, ...all(m.children)]);
      expect(new Set(all(menu))).toEqual(
        new Set(allowed.map((r) => r.fullPath).filter((p) => withNav.has(p))),
      );
    }
  });

  it('supports nested children with their own rules and nested nav', () => {
    const page = () => Promise.resolve({ default: () => null });
    const manifests: RouteManifest[] = [
      {
        path: 'team',
        portal: 'app',
        module: 'team',
        lazy: page,
        nav: { label: 'nav.team', icon: Users, order: 1 },
        children: [
          {
            path: 'invite',
            portal: 'app',
            permission: 'users:write',
            lazy: page,
            nav: { label: 'nav.team', icon: Users, order: 2 },
          },
          {
            path: 'list',
            portal: 'app',
            lazy: page,
            nav: { label: 'nav.team', icon: Users, order: 1 },
          },
        ],
      },
    ];
    const { routes, menu } = buildRoutes(null, 'TEAM_LEAD', ['team:read'], ['team'], manifests);
    const flat = flatten(routes);
    expect(byPath(flat, '/app/team/list')?.access).toBe('allowed');
    expect(byPath(flat, '/app/team/invite')?.access).toBe('forbidden-permission');
    expect(menu[0]?.children.map((c) => c.to)).toEqual(['/app/team/list']);
  });
});
