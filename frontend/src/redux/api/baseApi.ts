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
  tagTypes: [
    'Session',
    'Company',
    'User',
    'Invoice',
    'Attendance',
    'Dashboard',
    'Catalog',
    'ModuleRequest',
    'Settings',
    'Directory',
    'Employee',
    'Leave',
    'Document',
    'Report',
    'Payroll',
    'Project',
    'Task',
    'Channel',
    'Message',
    'Account',
    'Party',
    'Bank',
    'Voucher',
  ],
  endpoints: () => ({}),
});
