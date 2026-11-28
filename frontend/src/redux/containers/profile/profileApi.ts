import { baseApi } from '@/redux/api/baseApi';
import { profileUpdated } from '@/redux/containers/auth/authSlice';
import type { ApiBody, ApiResponse } from '@/types/contracts';

/** The signed-in user's own profile and password (every portal). */
export const profileApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    updateProfile: build.mutation<ApiResponse<'PATCH /profile'>, ApiBody<'PATCH /profile'>>({
      query: (body) => ({ url: '/profile', method: 'PATCH', body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          // Keep the top bar / user menu in sync without a refetch.
          dispatch(profileUpdated(data));
        } catch {
          /* error surfaced by the mutation hook */
        }
      },
      invalidatesTags: ['User'],
    }),
    changePassword: build.mutation<
      ApiResponse<'POST /profile/change-password'>,
      ApiBody<'POST /profile/change-password'>
    >({
      query: (body) => ({ url: '/profile/change-password', method: 'POST', body }),
    }),
  }),
});

export const { useUpdateProfileMutation, useChangePasswordMutation } = profileApi;
