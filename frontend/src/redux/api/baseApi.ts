import { createApi } from '@reduxjs/toolkit/query/react';

import { createBaseQuery } from './baseQuery';

/**
 * The single RTK Query API. Features and modules add endpoints with
 * `baseApi.injectEndpoints({ endpoints: (build) => ({ ... }) })`.
 * Register new cache tags here.
 */
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: createBaseQuery(),
  tagTypes: ['Session', 'Company', 'User', 'Invoice', 'Attendance', 'Dashboard'],
  endpoints: () => ({}),
});
