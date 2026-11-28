import { baseApi } from '@shared/api/baseApi';
import type { AdminCompanyDto, ApiResponse } from '@shared/types/contracts';

export const superAdminApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getCompanies: build.query<ApiResponse<'GET /admin/companies'>, void>({
      query: () => '/admin/companies',
      providesTags: ['Company'],
    }),
  }),
});

export const { useGetCompaniesQuery } = superAdminApi;
export type CompanyRow = AdminCompanyDto;
