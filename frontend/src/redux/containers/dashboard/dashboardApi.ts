import { baseApi } from '@/redux/api/baseApi';
import type { ApiResponse } from '@/types/contracts';

/** Stats for the company and employee home pages. */
export const dashboardApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getCompanyDashboard: build.query<ApiResponse<'GET /dashboard/company'>, void>({
      query: () => '/dashboard/company',
      providesTags: ['Dashboard'],
    }),
    getMyDashboard: build.query<ApiResponse<'GET /dashboard/me'>, void>({
      query: () => '/dashboard/me',
      providesTags: ['Dashboard'],
    }),
  }),
});

export const { useGetCompanyDashboardQuery, useGetMyDashboardQuery } = dashboardApi;
