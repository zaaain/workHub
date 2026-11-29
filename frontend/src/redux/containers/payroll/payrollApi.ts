import { baseApi } from '@/redux/api/baseApi';
import type { ApiResponse } from '@/types/contracts';

const runTags = ['Payroll', 'Dashboard', 'Voucher', 'Account'] as const;

/** Payroll runs and payslips. */
export const payrollApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getPayrollRuns: build.query<ApiResponse<'GET /payroll/runs'>, void>({
      query: () => '/payroll/runs',
      providesTags: ['Payroll'],
    }),
    getPayrollRun: build.query<ApiResponse<'GET /payroll/runs/:id'>, string>({
      query: (id) => `/payroll/runs/${encodeURIComponent(id)}`,
      providesTags: ['Payroll'],
    }),
    createPayrollRun: build.mutation<ApiResponse<'POST /payroll/runs'>, string>({
      query: (period) => ({ url: '/payroll/runs', method: 'POST', body: { period } }),
      invalidatesTags: [...runTags],
    }),
    recalculatePayrollRun: build.mutation<
      ApiResponse<'POST /payroll/runs/:id/recalculate'>,
      string
    >({
      query: (id) => ({
        url: `/payroll/runs/${encodeURIComponent(id)}/recalculate`,
        method: 'POST',
      }),
      invalidatesTags: [...runTags],
    }),
    finalizePayrollRun: build.mutation<ApiResponse<'POST /payroll/runs/:id/finalize'>, string>({
      query: (id) => ({ url: `/payroll/runs/${encodeURIComponent(id)}/finalize`, method: 'POST' }),
      invalidatesTags: [...runTags],
    }),
    payPayrollRun: build.mutation<ApiResponse<'POST /payroll/runs/:id/pay'>, string>({
      query: (id) => ({ url: `/payroll/runs/${encodeURIComponent(id)}/pay`, method: 'POST' }),
      invalidatesTags: [...runTags],
    }),
    deletePayrollRun: build.mutation<void, string>({
      query: (id) => ({ url: `/payroll/runs/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: [...runTags],
    }),
    getMyPayslips: build.query<ApiResponse<'GET /payslips/me'>, void>({
      query: () => '/payslips/me',
      providesTags: ['Payroll'],
    }),
    getPayslip: build.query<ApiResponse<'GET /payslips/:id'>, string>({
      query: (id) => `/payslips/${encodeURIComponent(id)}`,
      providesTags: ['Payroll'],
    }),
  }),
});

export const {
  useGetPayrollRunsQuery,
  useGetPayrollRunQuery,
  useCreatePayrollRunMutation,
  useRecalculatePayrollRunMutation,
  useFinalizePayrollRunMutation,
  usePayPayrollRunMutation,
  useDeletePayrollRunMutation,
  useGetMyPayslipsQuery,
  useGetPayslipQuery,
} = payrollApi;
