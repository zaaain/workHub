import { baseApi } from '@/redux/api/baseApi';
import { objectUrlResponse, type ObjectUrlResult } from '@/redux/api/download';
import type {
  ApiBody,
  ApiResponse,
  DocumentCategory,
  LeaveStatus,
  UpdateEmployeeRequestDto,
} from '@/types/contracts';

export interface ReportRange {
  from: string;
  to: string;
}

function uploadBody(file: File, category: DocumentCategory): FormData {
  const body = new FormData();
  body.append('file', file);
  body.append('category', category);
  return body;
}

/** HR: employee records, documents, progress reports and leave. */
export const hrApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getEmployees: build.query<ApiResponse<'GET /hr/employees'>, void>({
      query: () => '/hr/employees',
      providesTags: ['Employee'],
    }),
    getEmployee: build.query<ApiResponse<'GET /hr/employees/:id'>, string>({
      query: (id) => `/hr/employees/${encodeURIComponent(id)}`,
      providesTags: (_r, _e, id) => [{ type: 'Employee', id }],
    }),
    updateEmployee: build.mutation<
      ApiResponse<'PATCH /hr/employees/:id'>,
      { id: string; body: UpdateEmployeeRequestDto }
    >({
      query: ({ id, body }) => ({
        url: `/hr/employees/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Employee', 'Report', 'Payroll'],
    }),
    getMyEmployeeRecord: build.query<ApiResponse<'GET /hr/me'>, void>({
      query: () => '/hr/me',
      providesTags: ['Employee'],
    }),
    getEmployeeReport: build.query<
      ApiResponse<'GET /hr/employees/:id/report'>,
      { id: string } & ReportRange
    >({
      query: ({ id, from, to }) => ({
        url: `/hr/employees/${encodeURIComponent(id)}/report`,
        params: { from, to },
      }),
      providesTags: ['Report'],
    }),
    getMyReport: build.query<ApiResponse<'GET /reports/me'>, ReportRange>({
      query: (params) => ({ url: '/reports/me', params }),
      providesTags: ['Report'],
    }),

    // ---- documents
    getEmployeeDocuments: build.query<ApiResponse<'GET /hr/employees/:id/documents'>, string>({
      query: (id) => `/hr/employees/${encodeURIComponent(id)}/documents`,
      providesTags: ['Document'],
    }),
    uploadEmployeeDocument: build.mutation<
      ApiResponse<'POST /hr/employees/:id/documents'>,
      { id: string; file: File; category: DocumentCategory }
    >({
      query: ({ id, file, category }) => ({
        url: `/hr/employees/${encodeURIComponent(id)}/documents`,
        method: 'POST',
        body: uploadBody(file, category),
      }),
      invalidatesTags: ['Document'],
    }),
    getMyDocuments: build.query<ApiResponse<'GET /documents/me'>, void>({
      query: () => '/documents/me',
      providesTags: ['Document'],
    }),
    uploadMyDocument: build.mutation<
      ApiResponse<'POST /documents/me'>,
      { file: File; category: DocumentCategory }
    >({
      query: ({ file, category }) => ({
        url: '/documents/me',
        method: 'POST',
        body: uploadBody(file, category),
      }),
      invalidatesTags: ['Document'],
    }),
    downloadDocument: build.mutation<ObjectUrlResult, string>({
      query: (id) => ({
        url: `/documents/${encodeURIComponent(id)}/file`,
        responseHandler: objectUrlResponse,
      }),
    }),
    deleteDocument: build.mutation<void, string>({
      query: (id) => ({ url: `/documents/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['Document'],
    }),

    // ---- leave
    getLeaveRequests: build.query<ApiResponse<'GET /leave'>, LeaveStatus | void>({
      query: (status) => ({ url: '/leave', params: status ? { status } : {} }),
      providesTags: ['Leave'],
    }),
    decideLeave: build.mutation<
      ApiResponse<'POST /leave/:id/decide'>,
      { id: string; body: ApiBody<'POST /leave/:id/decide'> }
    >({
      query: ({ id, body }) => ({
        url: `/leave/${encodeURIComponent(id)}/decide`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Leave', 'Attendance', 'Dashboard', 'Report'],
    }),
    getMyLeave: build.query<ApiResponse<'GET /leave/me'>, void>({
      query: () => '/leave/me',
      providesTags: ['Leave'],
    }),
    getMyLeaveBalance: build.query<ApiResponse<'GET /leave/me/balance'>, void>({
      query: () => '/leave/me/balance',
      providesTags: ['Leave'],
    }),
    requestLeave: build.mutation<ApiResponse<'POST /leave/me'>, ApiBody<'POST /leave/me'>>({
      query: (body) => ({ url: '/leave/me', method: 'POST', body }),
      invalidatesTags: ['Leave', 'Dashboard'],
    }),
    cancelLeave: build.mutation<ApiResponse<'POST /leave/me/:id/cancel'>, string>({
      query: (id) => ({ url: `/leave/me/${encodeURIComponent(id)}/cancel`, method: 'POST' }),
      invalidatesTags: ['Leave', 'Dashboard'],
    }),
  }),
});

export const {
  useGetEmployeesQuery,
  useGetEmployeeQuery,
  useUpdateEmployeeMutation,
  useGetMyEmployeeRecordQuery,
  useGetEmployeeReportQuery,
  useGetMyReportQuery,
  useLazyGetEmployeeReportQuery,
  useGetEmployeeDocumentsQuery,
  useUploadEmployeeDocumentMutation,
  useGetMyDocumentsQuery,
  useUploadMyDocumentMutation,
  useDownloadDocumentMutation,
  useDeleteDocumentMutation,
  useGetLeaveRequestsQuery,
  useDecideLeaveMutation,
  useGetMyLeaveQuery,
  useGetMyLeaveBalanceQuery,
  useRequestLeaveMutation,
  useCancelLeaveMutation,
} = hrApi;
