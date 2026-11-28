import { render, type RenderResult } from '@testing-library/react';
import { type ReactElement } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';

import { findUserByEmail, loginResponseFor } from '@/mocks/db';
import { AppProviders } from '@/providers/AppProviders';
import { bootstrapFailed, sessionStarted } from '@/redux/containers/auth/authSlice';
import { makeStore, type AppStore } from '@/redux/store';
import type { LoginResponseDto } from '@/types/contracts';

export function sessionFor(email: string): LoginResponseDto {
  const user = findUserByEmail(email);
  if (!user) throw new Error(`No seeded user ${email}`);
  return loginResponseFor(user);
}

/** A store in the given auth state: an email (authenticated), 'anonymous' or 'checking'. */
export function storeAs(who: string): AppStore {
  const store = makeStore();
  if (who === 'anonymous') store.dispatch(bootstrapFailed());
  else if (who !== 'checking') store.dispatch(sessionStarted(sessionFor(who)));
  return store;
}

export function renderRoutes(
  routes: RouteObject[],
  { at, store = storeAs('anonymous') }: { at: string; store?: AppStore },
): RenderResult & { router: ReturnType<typeof createMemoryRouter>; store: AppStore } {
  const router = createMemoryRouter(routes, { initialEntries: [at] });
  const utils = render(
    <AppProviders store={store}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { ...utils, router, store };
}

export function renderWithStore(
  ui: ReactElement,
  store: AppStore = storeAs('anonymous'),
): RenderResult & { store: AppStore } {
  return { ...render(<AppProviders store={store}>{ui}</AppProviders>), store };
}
