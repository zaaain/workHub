import { createSlice } from '@reduxjs/toolkit';

import { sessionExpired } from '@/redux/api/session';
import { loggedOut, sessionStarted } from '@/redux/containers/auth/authSlice';
import type { BrandingDto, CompanyDto, ModuleKey } from '@/types/contracts';

export interface TenantState {
  company: Omit<CompanyDto, 'branding' | 'enabledModules'> | null;
  branding: BrandingDto | null;
  enabledModules: ModuleKey[];
}

export const initialTenantState: TenantState = {
  company: null,
  branding: null,
  enabledModules: [],
};

const tenantSlice = createSlice({
  name: 'tenant',
  initialState: initialTenantState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(sessionStarted, (_state, { payload }) => {
        if (!payload.company) return initialTenantState;
        const { branding, enabledModules, ...company } = payload.company;
        return { company, branding, enabledModules };
      })
      .addCase(loggedOut, () => initialTenantState)
      .addCase(sessionExpired, () => initialTenantState);
  },
  selectors: {
    selectCompany: (s) => s.company,
    selectBranding: (s) => s.branding,
    selectEnabledModules: (s) => s.enabledModules,
  },
});

export const { selectCompany, selectBranding, selectEnabledModules } = tenantSlice.selectors;
export const tenantReducer = tenantSlice.reducer;
export default tenantSlice;
