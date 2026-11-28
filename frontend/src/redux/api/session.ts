import { createAction } from '@reduxjs/toolkit';

/**
 * Session events emitted by the API layer. redux/containers/auth reacts to them.
 * Defined here so the API layer never imports the auth slice (avoids a cycle).
 */
export const tokenRefreshed = createAction<{ accessToken: string }>('session/tokenRefreshed');
export const sessionExpired = createAction('session/expired');

/** The minimal slice of RootState the API layer needs. The real store satisfies it structurally. */
export interface SessionAwareState {
  auth: { accessToken: string | null };
  tenant: { company: { id: string } | null };
}
