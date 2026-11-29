import { AlertTriangle, Building2, Inbox, Users, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { BarChart } from '@/components/common/BarChart';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useAuth } from '@/hooks/useAuth';
import { useGetAdminDashboardQuery } from '@/redux/containers/admin/adminApi';
import { formatMoney, formatNumber, formatPeriod } from '@/utils/format';

export default function AdminDashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useGetAdminDashboardQuery();

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('dashboard.welcome', { name: user?.name.split(' ')[0] ?? '' })}
        description={t('admin.dashboard.subtitle')}
      />
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t('admin.dashboard.companies')}
              icon={Building2}
              loading={isLoading}
              value={data?.companies.total ?? 0}
              hint={
                data &&
                t('admin.dashboard.companiesHint', {
                  active: data.companies.active,
                  trial: data.companies.trial,
                  suspended: data.companies.suspended,
                })
              }
            />
            <StatCard
              label={t('admin.dashboard.mrr')}
              icon={Wallet}
              tone="success"
              loading={isLoading}
              value={formatMoney(data?.mrr ?? 0)}
              hint={t('admin.dashboard.mrrHint')}
            />
            <StatCard
              label={t('admin.dashboard.outstanding')}
              icon={AlertTriangle}
              tone={data?.overdueInvoices ? 'destructive' : 'warning'}
              loading={isLoading}
              value={formatMoney(data?.outstanding ?? 0)}
              hint={data && t('admin.dashboard.overdueHint', { count: data.overdueInvoices })}
            />
            <StatCard
              label={t('admin.dashboard.users')}
              icon={Users}
              tone="muted"
              loading={isLoading}
              value={formatNumber(data?.users ?? 0)}
              hint={t('admin.dashboard.usersHint')}
            />
          </div>

          {data && data.pendingRequests > 0 && (
            <Link
              to="/admin/requests"
              data-testid="pending-requests"
              className="flex items-center justify-between gap-3 rounded-xl border border-warning bg-warning/10 p-4 text-sm transition-colors outline-none hover:bg-warning/20 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-2 font-medium">
                <Inbox className="size-4" aria-hidden />
                {t('admin.dashboard.pendingBanner', { count: data.pendingRequests })}
              </span>
              <span className="text-primary">{t('common.open')} →</span>
            </Link>
          )}

          <div className="grid gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>{t('admin.dashboard.revenue')}</CardTitle>
                <CardDescription>{t('admin.dashboard.revenueHint')}</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading || !data ? (
                  <Skeleton className="h-48 w-full" />
                ) : (
                  <BarChart
                    title={t('admin.dashboard.revenue')}
                    formatValue={formatMoney}
                    series={[
                      { key: 'collected', label: t('admin.dashboard.collected'), color: 'success' },
                      { key: 'unpaid', label: t('admin.dashboard.unpaid'), color: 'warning' },
                    ]}
                    data={data.revenueByMonth.map((m) => ({
                      label: formatPeriod(m.period),
                      values: { collected: m.collected, unpaid: m.billed - m.collected },
                    }))}
                  />
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>{t('admin.dashboard.adoption')}</CardTitle>
                <CardDescription>{t('admin.dashboard.adoptionHint')}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                {isLoading || !data
                  ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)
                  : data.moduleAdoption.map((m) => {
                      const total = Math.max(1, data.companies.total - data.companies.suspended);
                      return (
                        <div
                          key={m.module}
                          className="grid gap-1"
                          data-testid={`adoption-${m.module}`}
                        >
                          <div className="flex justify-between text-sm">
                            <span>{t(`nav.${m.module}`)}</span>
                            <span className="text-muted-foreground tabular-nums">
                              {m.companies}/{total}
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${(m.companies / total) * 100}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle>{t('admin.dashboard.recent')}</CardTitle>
              <Link
                to="/admin/companies"
                className="text-sm font-medium text-primary hover:underline"
              >
                {t('common.viewAll')}
              </Link>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {(data?.recentCompanies ?? []).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                    <Link
                      to={`/admin/companies/${c.id}`}
                      className="min-w-0 truncate font-medium hover:underline"
                    >
                      {c.name}
                    </Link>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="hidden text-sm text-muted-foreground sm:inline">
                        {formatMoney(c.monthlyFee)}
                      </span>
                      <StatusBadge status={c.status} />
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
