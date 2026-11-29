import { useCallback } from 'react';

import { settingsApi } from '@/redux/containers/settings/settingsApi';
import type { TenantState } from '@/redux/containers/tenant/tenantSlice';
import { useAppDispatch, useAppStore } from '@/redux/store/hooks';
import type { CompanySettingsDto } from '@/types/contracts';
import type { PdfCompany } from '@/utils/pdf/base';

function toLetterhead(tenant: TenantState, data: CompanySettingsDto | undefined): PdfCompany {
  const logoUrl = data?.logoUrl ?? tenant.branding?.logoUrl;
  return {
    name: data?.name ?? tenant.company?.name ?? 'WorkHub',
    primaryColor: data?.primaryColor ?? tenant.branding?.primaryColor ?? '#4f46e5',
    ...(logoUrl ? { logoUrl } : {}),
    ...(data?.address ? { address: data.address } : {}),
    ...(data?.phone ? { phone: data.phone } : {}),
    ...(data?.email ? { email: data.email } : {}),
    ...(data?.ntn ? { ntn: data.ntn } : {}),
  };
}

/**
 * Letterhead for generated PDFs (name, logo, colour, address, NTN). Returns an async getter that
 * waits for the company settings, so a PDF never goes out without the address.
 */
export function useLetterhead(): () => Promise<PdfCompany> {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  // Start loading early so the first click is instant.
  settingsApi.useGetSettingsQuery();
  return useCallback(async () => {
    const sub = dispatch(settingsApi.endpoints.getSettings.initiate());
    try {
      return toLetterhead(store.getState().tenant, await sub.unwrap());
    } catch {
      return toLetterhead(store.getState().tenant, undefined);
    } finally {
      sub.unsubscribe();
    }
  }, [dispatch, store]);
}
