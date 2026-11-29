import { baseApi } from '@/redux/api/baseApi';
import { modulesUpdated } from '@/redux/containers/tenant/tenantSlice';
import type {
  ApiBody,
  ApiResponse,
  ModuleRequestStatus,
  UpdateCatalogModuleRequestDto,
} from '@/types/contracts';

/** Module catalog: Super Admin manages it; company admins buy from it. */
export const catalogApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ---- platform
    getCatalog: build.query<ApiResponse<'GET /admin/catalog'>, void>({
      query: () => '/admin/catalog',
      providesTags: ['Catalog'],
    }),
    createCatalogModule: build.mutation<
      ApiResponse<'POST /admin/catalog'>,
      ApiBody<'POST /admin/catalog'>
    >({
      query: (body) => ({ url: '/admin/catalog', method: 'POST', body }),
      invalidatesTags: ['Catalog'],
    }),
    updateCatalogModule: build.mutation<
      ApiResponse<'PATCH /admin/catalog/:key'>,
      { key: string; body: UpdateCatalogModuleRequestDto }
    >({
      query: ({ key, body }) => ({
        url: `/admin/catalog/${encodeURIComponent(key)}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Catalog', 'Company', 'Invoice', 'Dashboard'],
    }),
    updateSuite: build.mutation<
      ApiResponse<'PUT /admin/catalog/suite'>,
      ApiBody<'PUT /admin/catalog/suite'>
    >({
      query: (body) => ({ url: '/admin/catalog/suite', method: 'PUT', body }),
      invalidatesTags: ['Catalog', 'Company', 'Invoice', 'Dashboard'],
    }),
    getModuleRequests: build.query<
      ApiResponse<'GET /admin/module-requests'>,
      ModuleRequestStatus | void
    >({
      query: (status) => ({ url: '/admin/module-requests', params: status ? { status } : {} }),
      providesTags: ['ModuleRequest'],
    }),
    decideModuleRequest: build.mutation<
      ApiResponse<'POST /admin/module-requests/:id/decide'>,
      { id: string; body: ApiBody<'POST /admin/module-requests/:id/decide'> }
    >({
      query: ({ id, body }) => ({
        url: `/admin/module-requests/${encodeURIComponent(id)}/decide`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['ModuleRequest', 'Company', 'Invoice', 'Dashboard', 'Catalog'],
    }),

    // ---- company admin
    getCompanyModules: build.query<ApiResponse<'GET /company/modules'>, void>({
      query: () => '/company/modules',
      providesTags: ['ModuleRequest', 'Catalog'],
      // Approved changes apply to the sidebar straight away (no new sign-in needed).
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(modulesUpdated(data.enabledModules));
        } catch {
          /* shown by the page */
        }
      },
    }),
    requestModules: build.mutation<
      ApiResponse<'POST /company/module-requests'>,
      ApiBody<'POST /company/module-requests'>
    >({
      query: (body) => ({ url: '/company/module-requests', method: 'POST', body }),
      invalidatesTags: ['ModuleRequest'],
    }),
    cancelModuleRequest: build.mutation<
      ApiResponse<'POST /company/module-requests/:id/cancel'>,
      string
    >({
      query: (id) => ({
        url: `/company/module-requests/${encodeURIComponent(id)}/cancel`,
        method: 'POST',
      }),
      invalidatesTags: ['ModuleRequest'],
    }),
  }),
});

export const {
  useGetCatalogQuery,
  useCreateCatalogModuleMutation,
  useUpdateCatalogModuleMutation,
  useUpdateSuiteMutation,
  useGetModuleRequestsQuery,
  useDecideModuleRequestMutation,
  useGetCompanyModulesQuery,
  useRequestModulesMutation,
  useCancelModuleRequestMutation,
} = catalogApi;
