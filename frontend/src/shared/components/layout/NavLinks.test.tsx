import { screen } from '@testing-library/react';
import { LayoutDashboard, Users } from 'lucide-react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import type { NavItem } from '@shared/types/routes';

import { renderWithStore } from '../../../test/utils';
import { NavLinks } from './NavLinks';

const items: NavItem[] = [
  {
    id: '/app',
    to: '/app',
    label: 'nav.dashboard',
    icon: LayoutDashboard,
    order: 0,
    primary: true,
    children: [],
  },
  {
    id: '/app/team',
    to: '/app/team',
    label: 'nav.team',
    icon: Users,
    order: 1,
    primary: true,
    children: [],
  },
];

function renderNav(collapsed: boolean) {
  const router = createMemoryRouter(
    [{ path: '*', element: <NavLinks items={items} collapsed={collapsed} /> }],
    {
      initialEntries: ['/app/team'],
    },
  );
  return renderWithStore(<RouterProvider router={router} />);
}

describe('NavLinks', () => {
  it.each([false, true])('applies real classes and active state (collapsed=%s)', (collapsed) => {
    renderNav(collapsed);
    const active = screen.getByRole('link', { name: 'Team Members' });
    const inactive = screen.getByRole('link', { name: 'Dashboard' });
    // Regression: tooltip Slot must not stringify NavLink's className function.
    expect(active.className).not.toContain('=>');
    expect(active).toHaveClass('h-10');
    expect(active).toHaveClass('text-primary');
    expect(inactive).not.toHaveClass('text-primary');
  });
});
