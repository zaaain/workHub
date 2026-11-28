import { baseApi } from '@/redux/api/baseApi';
import type {
  ApiBody,
  ApiResponse,
  InvoiceStatus,
  UpdateCompanyRequestDto,
} from '@/types/contracts';

/** Super Admin endpoints (platform roles only). */
export const adminApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAdminDashboard: build.query<ApiResponse<'GET /admin/dashboard'>, void>({
      query: () => '/admin/dashboard',
      providesTags: ['Dashboard'],
    }),
    getCompanies: build.query<ApiResponse<'GET /admin/companies'>, void>({
      query: () => '/admin/companies',
      providesTags: ['Company'],
    }),
    getCompany: build.query<ApiResponse<'GET /admin/companies/:id'>, string>({
      query: (id) => `/admin/companies/${encodeURIComponent(id)}`,
      providesTags: (_r, _e, id) => [{ type: 'Company', id }],
    }),
    registerCompany: build.mutation<
      ApiResponse<'POST /admin/companies'>,
      ApiBody<'POST /admin/companies'>
    >({
      query: (body) => ({ url: '/admin/companies', method: 'POST', body }),
      invalidatesTags: ['Company', 'Invoice', 'Dashboard'],
    }),
    updateCompany: build.mutation<
      ApiResponse<'PATCH /admin/companies/:id'>,
      { id: string; body: UpdateCompanyRequestDto }
    >({
      query: ({ id, body }) => ({
        url: `/admin/companies/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Company', 'Invoice', 'Dashboard'],
    }),
    getInvoices: build.query<ApiResponse<'GET /admin/invoices'>, InvoiceStatus | void>({
      query: (status) => ({ url: '/admin/invoices', params: status ? { status } : {} }),
      providesTags: ['Invoice'],
    }),
    payInvoice: build.mutation<ApiResponse<'POST /admin/invoices/:id/pay'>, string>({
      query: (id) => ({ url: `/admin/invoices/${encodeURIComponent(id)}/pay`, method: 'POST' }),
      invalidatesTags: ['Invoice', 'Company', 'Dashboard'],
    }),
  }),
});

export const {
  useGetAdminDashboardQuery,
  useGetCompaniesQuery,
  useGetCompanyQuery,
  useRegisterCompanyMutation,
  useUpdateCompanyMutation,
  useGetInvoicesQuery,
  usePayInvoiceMutation,
} = adminApi;
