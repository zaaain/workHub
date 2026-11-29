import { screen } from '@testing-library/react';

import { renderRoutes, sessionFor, storeAs } from '@tests/utils';

import { buildRoutes } from './buildRoutes';

function routesFor(email: string) {
  const s = sessionFor(email);
  return buildRoutes(s.user, s.role, s.permissions, s.company?.enabledModules ?? []).routes;
}

describe('generated router', () => {
  it('employee opening /app/... gets 403', async () => {
    renderRoutes(routesFor('employee@acme.test'), {
      at: '/app/team',
      store: storeAs('employee@acme.test'),
    });
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  });

  it('admin@beta.test opening a disabled module sees the Upgrade page', async () => {
    renderRoutes(routesFor('admin@beta.test'), {
      at: '/app/payroll',
      store: storeAs('admin@beta.test'),
    });
    expect(
      await screen.findByRole('heading', { name: "Payroll isn't part of your plan" }),
    ).toBeInTheDocument();
  });

  it('unknown path inside a portal shows 404', async () => {
    renderRoutes(routesFor('admin@acme.test'), {
      at: '/app/does-not-exist',
      store: storeAs('admin@acme.test'),
    });
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('allowed route lazy-loads its page', async () => {
    renderRoutes(routesFor('admin@acme.test'), {
      at: '/app/hr',
      store: storeAs('admin@acme.test'),
    });
    expect(await screen.findByRole('heading', { name: 'Employees' })).toBeInTheDocument();
  });
});
