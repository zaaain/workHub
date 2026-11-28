import type {
  ForgotPasswordRequestDto,
  LoginRequestDto,
  LoginResponseDto,
  MeResponseDto,
  RefreshResponseDto,
  ResetPasswordRequestDto,
} from '@workhub/shared-types';

import { baseApi } from '@shared/api/baseApi';

import { loggedOut, sessionStarted } from './authSlice';

export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    login: build.mutation<LoginResponseDto, LoginRequestDto>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(sessionStarted(data));
        } catch {
          /* error surfaced by the mutation hook */
        }
      },
    }),
    refresh: build.mutation<RefreshResponseDto, void>({
      query: () => ({ url: '/auth/refresh', method: 'POST' }),
    }),
    me: build.query<MeResponseDto, void>({
      query: () => '/auth/me',
      providesTags: ['Session'],
    }),
    logout: build.mutation<void, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } finally {
          // Sign out locally even if the server call fails.
          dispatch(loggedOut());
          dispatch(baseApi.util.resetApiState());
        }
      },
    }),
    forgotPassword: build.mutation<{ ok: true }, ForgotPasswordRequestDto>({
      query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }),
    }),
    resetPassword: build.mutation<{ ok: true }, ResetPasswordRequestDto>({
      query: (body) => ({ url: '/auth/reset-password', method: 'POST', body }),
    }),
  }),
});

export const {
  useLoginMutation,
  useLogoutMutation,
  useMeQuery,
  useForgotPasswordMutation,
  useResetPasswordMutation,
} = authApi;
