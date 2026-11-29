import { baseApi } from '@/redux/api/baseApi';
import { companyProfileUpdated } from '@/redux/containers/tenant/tenantSlice';
import type { ApiBody, ApiResponse, CompanySettingsDto } from '@/types/contracts';

import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';

function syncBranding(
  dispatch: ThunkDispatch<unknown, unknown, UnknownAction>,
  s: CompanySettingsDto,
) {
  dispatch(
    companyProfileUpdated({
      name: s.name,
      branding: { logoUrl: s.logoUrl, primaryColor: s.primaryColor },
    }),
  );
}

/** Company profile, branding and policies (COMPANY_ADMIN). */
export const settingsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getSettings: build.query<ApiResponse<'GET /company/settings'>, void>({
      query: () => '/company/settings',
      providesTags: ['Settings'],
    }),
    updateSettings: build.mutation<
      ApiResponse<'PATCH /company/settings'>,
      ApiBody<'PATCH /company/settings'>
    >({
      query: (body) => ({ url: '/company/settings', method: 'PATCH', body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          syncBranding(dispatch, (await queryFulfilled).data);
        } catch {
          /* shown by the form */
        }
      },
      invalidatesTags: ['Settings'],
    }),
    uploadLogo: build.mutation<ApiResponse<'POST /company/logo'>, File>({
      query: (file) => {
        const body = new FormData();
        body.append('file', file);
        return { url: '/company/logo', method: 'POST', body };
      },
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          syncBranding(dispatch, (await queryFulfilled).data);
        } catch {
          /* shown by the form */
        }
      },
      invalidatesTags: ['Settings'],
    }),
  }),
});

export const { useGetSettingsQuery, useUpdateSettingsMutation, useUploadLogoMutation } =
  settingsApi;
