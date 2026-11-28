import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { ShellBrand, ShellUser } from '@shared/components/layout/types';
import type { Portal } from '@shared/types/contracts';

import { useTenant } from '../tenant/hooks';
import { useAuth } from './hooks';
import { useSignOut } from './useSignOut';

/** Everything a portal layout needs to render the AppShell. Null until authenticated. */
export function usePortalShell(
  portal: Portal,
): { brand: ShellBrand; user: ShellUser; onLogout: () => void } | null {
  const { user, role } = useAuth();
  const { company, branding } = useTenant();
  const signOut = useSignOut();
  const { t } = useTranslation();

  return useMemo(() => {
    if (!user || !role) return null;
    const brand: ShellBrand = company
      ? { name: company.name, logoUrl: branding?.logoUrl, subtitle: t(`portal.${portal}`) }
      : { name: t('app.name'), subtitle: t(`portal.${portal}`) };
    return {
      brand,
      user: { name: user.name, email: user.email, avatarUrl: user.avatarUrl, role },
      onLogout: () => {
        void signOut();
      },
    };
  }, [user, role, company, branding, portal, signOut, t]);
}

/** Session data for the placeholder dashboards. */
export function useSessionSummary() {
  const { user, role, permissions } = useAuth();
  const { company, enabledModules } = useTenant();
  return { user, role, permissions, enabledModules, companyName: company?.name ?? null };
}
