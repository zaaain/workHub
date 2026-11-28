import { baseApi } from '@/redux/api/baseApi';
import type { ApiBody, ApiResponse, UpdateUserRequestDto } from '@/types/contracts';

/** Users of the signed-in company (Team module). */
export const usersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getUsers: build.query<ApiResponse<'GET /users'>, void>({
      query: () => '/users',
      providesTags: ['User'],
    }),
    createUser: build.mutation<ApiResponse<'POST /users'>, ApiBody<'POST /users'>>({
      query: (body) => ({ url: '/users', method: 'POST', body }),
      invalidatesTags: ['User', 'Dashboard', 'Attendance'],
    }),
    updateUser: build.mutation<
      ApiResponse<'PATCH /users/:id'>,
      { id: string; body: UpdateUserRequestDto }
    >({
      query: ({ id, body }) => ({
        url: `/users/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['User', 'Dashboard', 'Attendance'],
    }),
  }),
});

export const { useGetUsersQuery, useCreateUserMutation, useUpdateUserMutation } = usersApi;
