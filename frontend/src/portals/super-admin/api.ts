import { baseApi } from '@shared/api/baseApi';

export interface CompanyRow {
  id: string;
  name: string;
  slug: string;
  plan: 'starter' | 'business' | 'enterprise';
  status: 'active' | 'trial' | 'suspended';
  employees: number;
  enabledModules: string[];
  createdAt: string;
}

export const superAdminApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getCompanies: build.query<CompanyRow[], void>({
      query: () => '/admin/companies',
      providesTags: ['Company'],
    }),
  }),
});

export const { useGetCompaniesQuery } = superAdminApi;
