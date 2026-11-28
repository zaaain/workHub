import { createAsyncThunk } from '@reduxjs/toolkit';

import { tokenRefreshed } from '@shared/api/session';

import { authApi } from './authApi';
import { bootstrapFailed, checking, sessionStarted } from './authSlice';

/**
 * On app start: the refresh token (httpOnly cookie) is exchanged for an access token,
 * then /auth/me rehydrates user, role, permissions and tenant.
 */
export const bootstrapSession = createAsyncThunk(
  'auth/bootstrap',
  async (_: void, { dispatch }) => {
    dispatch(checking());
    const refresh = dispatch(authApi.endpoints.refresh.initiate(undefined, { track: false }));
    const refreshResult = await refresh;
    if (!('data' in refreshResult) || !refreshResult.data) {
      dispatch(bootstrapFailed());
      return false;
    }
    const { accessToken } = refreshResult.data;
    dispatch(tokenRefreshed({ accessToken }));

    const me = dispatch(
      authApi.endpoints.me.initiate(undefined, { subscribe: false, forceRefetch: true }),
    );
    const meResult = await me;
    if (!meResult.data) {
      dispatch(bootstrapFailed());
      return false;
    }
    dispatch(sessionStarted({ accessToken, ...meResult.data }));
    return true;
  },
);
