import { render } from '@testing-library/react';
import { type ReactElement } from 'react';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';

import type { LoginResponseDto } from '@workhub/shared-types';

import { makeStore } from '@app/store';
import { bootstrapFailed, sessionStarted } from '@features/auth/authSlice';
import { findUserByEmail, loginResponseFor } from '@mocks/db';

export function sessionFor(email: string): LoginResponseDto {
  const user = findUserByEmail(email);
  if (!user) throw new Error(`No seeded user ${email}`);
  return loginResponseFor(user);
}

/** A store in the given auth state: an email (authenticated), 'anonymous' or 'checking'. */
export function storeAs(who: string) {
  const store = makeStore();
  if (who === 'anonymous') store.dispatch(bootstrapFailed());
  else if (who !== 'checking') store.dispatch(sessionStarted(sessionFor(who)));
  return store;
}

export function renderRoutes(
  routes: RouteObject[],
  { at, store = storeAs('anonymous') }: { at: string; store?: ReturnType<typeof makeStore> },
) {
  const router = createMemoryRouter(routes, { initialEntries: [at] });
  const utils = render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
  return { ...utils, router, store };
}

export function renderWithStore(ui: ReactElement, store = storeAs('anonymous')) {
  return { ...render(<Provider store={store}>{ui}</Provider>), store };
}
