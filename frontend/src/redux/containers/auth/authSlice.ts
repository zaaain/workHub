import { createAction, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { sessionExpired, tokenRefreshed } from '@/redux/api/session';
import type { LoginResponseDto, Permission, Role, UserDto } from '@/types/contracts';

export type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated';

export interface AuthState {
  status: AuthStatus;
  /** In memory only. Never persisted to localStorage/sessionStorage. */
  accessToken: string | null;
  user: UserDto | null;
  role: Role | null;
  permissions: Permission[];
  /**
   * Why there is no session: `logout` (user chose to, so no ?redirect= back), `expired`
   * (refresh failed, so show a message and keep ?redirect=), or null (never signed in).
   */
  reason: 'expired' | 'logout' | null;
}

export const initialAuthState: AuthState = {
  status: 'checking',
  accessToken: null,
  user: null,
  role: null,
  permissions: [],
  reason: null,
};

/** Dispatched after login or a successful refresh+me bootstrap. tenantSlice listens too. */
export const sessionStarted = createAction<LoginResponseDto>('auth/sessionStarted');
export const loggedOut = createAction('auth/loggedOut');

const authSlice = createSlice({
  name: 'auth',
  initialState: initialAuthState,
  reducers: {
    bootstrapFailed(state) {
      Object.assign(state, initialAuthState, { status: 'unauthenticated' });
    },
    checking(state) {
      state.status = 'checking';
    },
    /** The signed-in user changed their profile (name, phone, …). */
    profileUpdated(state, { payload }: PayloadAction<UserDto>) {
      state.user = payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(sessionStarted, (state, { payload }: PayloadAction<LoginResponseDto>) => {
        state.status = 'authenticated';
        state.accessToken = payload.accessToken;
        state.user = payload.user;
        state.role = payload.role;
        state.permissions = payload.permissions;
        state.reason = null;
      })
      .addCase(tokenRefreshed, (state, { payload }) => {
        state.accessToken = payload.accessToken;
      })
      .addCase(loggedOut, () => ({
        ...initialAuthState,
        status: 'unauthenticated',
        reason: 'logout',
      }))
      .addCase(sessionExpired, () => ({
        ...initialAuthState,
        status: 'unauthenticated',
        reason: 'expired',
      }));
  },
  selectors: {
    selectAuth: (s) => s,
    selectAuthStatus: (s) => s.status,
    selectAccessToken: (s) => s.accessToken,
    selectUser: (s) => s.user,
    selectRole: (s) => s.role,
    selectPermissions: (s) => s.permissions,
    selectIsAuthenticated: (s) => s.status === 'authenticated',
  },
});

export const { bootstrapFailed, checking, profileUpdated } = authSlice.actions;
export const {
  selectAuth,
  selectAuthStatus,
  selectAccessToken,
  selectUser,
  selectRole,
  selectPermissions,
  selectIsAuthenticated,
} = authSlice.selectors;
export const authReducer = authSlice.reducer;
export default authSlice;
