import { screen } from '@testing-library/react';
import { Route, Routes, MemoryRouter } from 'react-router';

import { Can } from '@/components/common/Can';
import { sessionExpired } from '@/redux/api/session';
import { loggedOut } from '@/redux/containers/auth/authSlice';
import { renderRoutes, renderWithStore, storeAs } from '@tests/utils';

import { GuestRoute } from './GuestRoute';
import { ModuleGuard } from './ModuleGuard';
import { PermissionGuard } from './PermissionGuard';
import { ProtectedRoute } from './ProtectedRoute';
import { RoleGuard } from './RoleGuard';

const Secret = () => <p>secret content</p>;

describe('ProtectedRoute', () => {
  const routes = (at = '/app/hr') => [
    { path: '/login', element: <p>login page</p> },
    {
      path: '/app/hr',
      element: <ProtectedRoute />,
      children: [{ index: true, element: <Secret /> }],
    },
    { path: at, element: <p>unused</p> },
  ];

  it('redirects anonymous users to /login with a redirect param', () => {
    const { router } = renderRoutes(routes(), { at: '/app/hr?tab=1' });
    expect(screen.getByText('login page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe(`?redirect=${encodeURIComponent('/app/hr?tab=1')}`);
  });

  it('shows the full-screen loader while checking', () => {
    renderRoutes(routes(), { at: '/app/hr', store: storeAs('checking') });
    expect(screen.getByTestId('full-screen-loader')).toBeInTheDocument();
  });

  it('goes to a clean /login after an explicit logout', () => {
    const store = storeAs('hr@acme.test');
    store.dispatch(loggedOut());
    const { router } = renderRoutes(routes(), { at: '/app/hr', store });
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('');
  });

  it('keeps ?redirect= when the session expired', () => {
    const store = storeAs('hr@acme.test');
    store.dispatch(sessionExpired());
    const { router } = renderRoutes(routes(), { at: '/app/hr', store });
    expect(router.state.location.search).toBe(`?redirect=${encodeURIComponent('/app/hr')}`);
  });

  it('renders content when authenticated', () => {
    renderRoutes(routes(), { at: '/app/hr', store: storeAs('hr@acme.test') });
    expect(screen.getByText('secret content')).toBeInTheDocument();
  });
});

describe('GuestRoute', () => {
  const routes = [
    {
      path: '/login',
      element: <GuestRoute />,
      children: [{ index: true, element: <p>login form</p> }],
    },
    { path: '/me', element: <p>employee home</p> },
    { path: '/me/profile', element: <p>employee profile</p> },
    { path: '/app', element: <p>company home</p> },
    { path: '/admin', element: <p>admin home</p> },
  ];

  it('shows the page to anonymous users', () => {
    renderRoutes(routes, { at: '/login' });
    expect(screen.getByText('login form')).toBeInTheDocument();
  });

  it.each([
    ['employee@acme.test', 'employee home'],
    ['accounts@acme.test', 'company home'],
    ['support@workhub.test', 'admin home'],
  ])('sends %s to their portal', (email, text) => {
    renderRoutes(routes, { at: '/login', store: storeAs(email) });
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('honours ?redirect= inside the user portal but not outside it', () => {
    renderRoutes(routes, {
      at: '/login?redirect=%2Fme%2Fprofile',
      store: storeAs('employee@acme.test'),
    });
    expect(screen.getByText('employee profile')).toBeInTheDocument();
  });

  it('ignores a redirect to another portal', () => {
    renderRoutes(routes, { at: '/login?redirect=%2Fadmin', store: storeAs('employee@acme.test') });
    expect(screen.getByText('employee home')).toBeInTheDocument();
  });
});

function renderGuard(element: React.ReactElement, email: string) {
  return renderWithStore(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={element}>
          <Route index element={<Secret />} />
        </Route>
      </Routes>
    </MemoryRouter>,
    storeAs(email),
  );
}

describe('RoleGuard', () => {
  it('renders the 403 page for a role not in the list', () => {
    renderGuard(<RoleGuard roles={['COMPANY_ADMIN']} />, 'employee@acme.test');
    expect(screen.getByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.queryByText('secret content')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to home' })).toHaveAttribute('href', '/me');
  });

  it('renders children for an allowed role', () => {
    renderGuard(<RoleGuard roles={['COMPANY_ADMIN', 'HR_MANAGER']} />, 'hr@acme.test');
    expect(screen.getByText('secret content')).toBeInTheDocument();
  });
});

describe('ModuleGuard', () => {
  it('renders the Upgrade page when the module is disabled', () => {
    renderGuard(<ModuleGuard module="payroll" />, 'admin@beta.test');
    expect(
      screen.getByRole('heading', { name: "Payroll isn't part of your plan" }),
    ).toBeInTheDocument();
    expect(screen.queryByText('secret content')).not.toBeInTheDocument();
  });

  it('renders children when the module is enabled', () => {
    renderGuard(<ModuleGuard module="tasks" />, 'admin@beta.test');
    expect(screen.getByText('secret content')).toBeInTheDocument();
  });
});

describe('PermissionGuard', () => {
  it('renders the 403 page without the permission', () => {
    renderGuard(<PermissionGuard permission="accounting:write" />, 'hr@acme.test');
    expect(screen.getByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  });

  it('supports all/any modes', () => {
    renderGuard(
      <PermissionGuard permission={['hr:read', 'accounting:read']} mode="any" />,
      'hr@acme.test',
    );
    expect(screen.getByText('secret content')).toBeInTheDocument();
  });

  it('requires all permissions by default', () => {
    renderGuard(<PermissionGuard permission={['hr:read', 'accounting:read']} />, 'hr@acme.test');
    expect(screen.queryByText('secret content')).not.toBeInTheDocument();
  });
});

describe('<Can>', () => {
  it('shows children only with the permission, otherwise the fallback', () => {
    renderWithStore(
      <>
        <Can permission="users:write">
          <button type="button">Invite</button>
        </Can>
        <Can permission="accounting:write" fallback={<span>read only</span>}>
          <button type="button">Post journal</button>
        </Can>
      </>,
      storeAs('hr@acme.test'),
    );
    expect(screen.queryByRole('button', { name: 'Invite' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Post journal' })).not.toBeInTheDocument();
    expect(screen.getByText('read only')).toBeInTheDocument();
  });

  it('shows children to a user with the permission', () => {
    renderWithStore(
      <Can permission="users:write">
        <button type="button">Invite</button>
      </Can>,
      storeAs('admin@acme.test'),
    );
    expect(screen.getByRole('button', { name: 'Invite' })).toBeInTheDocument();
  });
});
