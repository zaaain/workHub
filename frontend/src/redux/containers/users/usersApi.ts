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
      invalidatesTags: ['User', 'Dashboard', 'Attendance', 'Directory', 'Employee'],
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
    deleteUser: build.mutation<void, string>({
      query: (id) => ({ url: `/users/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['User', 'Dashboard', 'Attendance', 'Directory', 'Employee', 'Task'],
    }),
    /** Colleagues for pickers (chat, assignees). Any company user may read it. */
    getDirectory: build.query<ApiResponse<'GET /directory'>, void>({
      query: () => '/directory',
      providesTags: ['Directory'],
    }),
  }),
});

export const {
  useGetUsersQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,
  useGetDirectoryQuery,
} = usersApi;
