import { Building2, KeyRound, LayoutGrid, ListTree, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ModuleErrorBoundary } from '@shared/errors/ModuleErrorBoundary';
import {
  isModuleActive,
  missingModuleDependencies,
  type ModuleKey,
  type Permission,
  type Role,
  type UserDto,
} from '@shared/types/contracts';
import type { NavItem } from '@shared/types/routes';
import { Avatar } from '@shared/ui/avatar';
import { Badge } from '@shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@shared/ui/card';
import { PageHeader } from '@shared/ui/page-header';

interface DashboardSummaryProps {
  user: UserDto | null;
  role: Role | null;
  permissions: Permission[];
  enabledModules: ModuleKey[];
  companyName: string | null;
  menu: NavItem[];
}

/** Placeholder dashboard: shows the session exactly as the app sees it. */
export function DashboardSummary({
  user,
  role,
  permissions,
  enabledModules,
  companyName,
  menu,
}: DashboardSummaryProps) {
  const { t } = useTranslation();
  if (!user || !role) return null;
  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('dashboard.welcome', { name: user.name.split(' ')[0] })}
        description={t('dashboard.subtitle')}
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ModuleErrorBoundary name="dashboard.user">
          <Card data-testid="card-user">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm text-muted-foreground">
                <UserRound className="size-4" aria-hidden /> {t('dashboard.user')}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center gap-3">
              <Avatar name={user.name} src={user.avatarUrl} />
              <div className="grid min-w-0">
                <span className="truncate font-medium">{user.name}</span>
                <span className="truncate text-sm text-muted-foreground">{user.email}</span>
              </div>
            </CardContent>
          </Card>
        </ModuleErrorBoundary>

        <Card data-testid="card-role">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm text-muted-foreground">
              <KeyRound className="size-4" aria-hidden /> {t('dashboard.role')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Badge className="text-sm" data-testid="dashboard-role">
              {role}
            </Badge>
          </CardContent>
        </Card>

        <Card data-testid="card-company">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm text-muted-foreground">
              <Building2 className="size-4" aria-hidden /> {t('dashboard.company')}
            </CardTitle>
          </CardHeader>
          <CardContent className="font-medium">
            {companyName ?? t('dashboard.noCompany')}
          </CardContent>
        </Card>

        <Card className="md:col-span-2 xl:col-span-1" data-testid="card-modules">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm text-muted-foreground">
              <LayoutGrid className="size-4" aria-hidden /> {t('dashboard.modules')}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {enabledModules.length === 0 ? (
              <span className="text-sm text-muted-foreground">{t('dashboard.noModules')}</span>
            ) : (
              enabledModules.map((m) => {
                const active = isModuleActive(m, enabledModules);
                const needs = missingModuleDependencies(m, enabledModules)
                  .map((d) => t(`nav.${d}`))
                  .join(', ');
                return (
                  <Badge
                    key={m}
                    variant={active ? 'success' : 'warning'}
                    title={active ? undefined : t('errors.upgradeRequires', { modules: needs })}
                    data-active={active}
                  >
                    {t(`nav.${m}`)}
                  </Badge>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2" data-testid="card-permissions">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm text-muted-foreground">
              <KeyRound className="size-4" aria-hidden /> {t('dashboard.permissions')} (
              {permissions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {permissions.map((p) => (
              <Badge key={p} variant="outline" className="font-mono" dir="ltr">
                {p}
              </Badge>
            ))}
          </CardContent>
        </Card>

        <Card className="md:col-span-2 xl:col-span-3" data-testid="card-nav">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm text-muted-foreground">
              <ListTree className="size-4" aria-hidden /> {t('dashboard.navigation')}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {menu.map((item) => (
              <Badge key={item.id} variant="secondary" className="font-mono" dir="ltr">
                {item.to}
              </Badge>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
