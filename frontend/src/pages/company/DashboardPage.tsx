import {
  CalendarClock,
  Clock,
  Landmark,
  SquareKanban,
  UserCheck,
  Users,
  UserX,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/common/Badge';
import { BarChart } from '@/components/common/BarChart';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { StatCard } from '@/components/common/StatCard';
import { StatLink } from '@/components/common/StatLink';
import { useAuth } from '@/hooks/useAuth';
import { useModuleEnabled, useTenant } from '@/hooks/useTenant';
import { useGetCompanyDashboardQuery } from '@/redux/containers/dashboard/dashboardApi';
import { SELLABLE_MODULE_KEYS } from '@/types/contracts';
import { isWeekend, todayISO } from '@/utils/date';
import { formatDayShort, formatMoney, formatPeriod } from '@/utils/format';

export default function CompanyDashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { company, enabledModules } = useTenant();
  const attendanceOn = useModuleEnabled('attendance');
  const { data, isLoading, isError, error, refetch } = useGetCompanyDashboardQuery();

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('dashboard.welcome', { name: user?.name.split(' ')[0] ?? '' })}
        description={t('company.dashboard.subtitle', { company: company?.name ?? '' })}
      />
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t('company.dashboard.users')}
              icon={Users}
              loading={isLoading}
              value={data?.totalUsers ?? 0}
              hint={data && t('company.dashboard.usersHint', { active: data.activeUsers })}
            />
            <StatCard
              label={t('company.dashboard.present')}
              icon={UserCheck}
              tone="success"
              loading={isLoading}
              value={attendanceOn ? (data?.presentToday ?? 0) : '—'}
              hint={isWeekend(todayISO()) ? t('company.dashboard.weekend') : undefined}
            />
            <StatCard
              label={t('company.dashboard.late')}
              icon={Clock}
              tone="warning"
              loading={isLoading}
              value={attendanceOn ? (data?.lateToday ?? 0) : '—'}
            />
            <StatCard
              label={t('company.dashboard.absent')}
              icon={UserX}
              tone="destructive"
              loading={isLoading}
              value={attendanceOn ? (data?.absentToday ?? 0) : '—'}
              hint={attendanceOn ? t('company.dashboard.absentHint') : undefined}
            />
          </div>

          {data && (data.tasks ?? data.leave ?? data.payroll ?? data.accounting) && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="module-widgets">
              {data.tasks && (
                <StatLink
                  to="/app/tasks"
                  label={t('company.dashboard.openTasks')}
                  icon={SquareKanban}
                  value={data.tasks.open}
                  tone={data.tasks.overdue > 0 ? 'warning' : 'primary'}
                  hint={t('company.dashboard.overdueHint', { count: data.tasks.overdue })}
                />
              )}
              {data.leave && (
                <StatLink
                  to="/app/hr/leave"
                  label={t('company.dashboard.pendingLeave')}
                  icon={CalendarClock}
                  value={data.leave.pending}
                  tone={data.leave.pending > 0 ? 'warning' : 'muted'}
                  hint={t('company.dashboard.onLeaveToday', { count: data.leave.onLeaveToday })}
                />
              )}
              {data.payroll !== undefined && (
                <StatLink
                  to="/app/payroll"
                  label={t('company.dashboard.lastPayroll')}
                  icon={Wallet}
                  value={data.payroll ? formatMoney(data.payroll.net) : '—'}
                  hint={
                    data.payroll
                      ? `${formatPeriod(data.payroll.lastPeriod)} · ${t(`status.${data.payroll.status}`)}`
                      : undefined
                  }
                />
              )}
              {data.accounting && (
                <StatLink
                  to="/app/accounting"
                  label={t('company.dashboard.cash')}
                  icon={Landmark}
                  tone="success"
                  value={formatMoney(data.accounting.cash)}
                  hint={t('company.dashboard.receivable', {
                    amount: formatMoney(data.accounting.debtors),
                  })}
                />
              )}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>{t('company.dashboard.chart')}</CardTitle>
                <CardDescription>{t('company.dashboard.chartHint')}</CardDescription>
              </CardHeader>
              <CardContent>
                {!attendanceOn ? (
                  <EmptyState title={t('company.dashboard.attendanceOff')} />
                ) : isLoading || !data ? (
                  <Skeleton className="h-48 w-full" />
                ) : (
                  <BarChart
                    title={t('company.dashboard.chart')}
                    series={[
                      { key: 'present', label: t('status.present'), color: 'success' },
                      { key: 'late', label: t('status.late'), color: 'warning' },
                      { key: 'absent', label: t('status.absent'), color: 'destructive' },
                    ]}
                    data={data.last7Days.map((d) => ({
                      label: formatDayShort(d.date),
                      values: { present: d.present, late: d.late, absent: d.absent },
                    }))}
                  />
                )}
              </CardContent>
            </Card>

            <div className="grid content-start gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>{t('company.dashboard.byRole')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="grid gap-2 text-sm">
                    {(data?.usersByRole ?? []).map((r) => (
                      <li key={r.role} className="flex items-center justify-between">
                        <span>{t(`roles.${r.role}`)}</span>
                        <span className="font-medium tabular-nums">{r.count}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
              <Card data-testid="card-modules">
                <CardHeader>
                  <CardTitle>{t('company.dashboard.modules')}</CardTitle>
                  <CardDescription>{t('company.dashboard.modulesHint')}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {SELLABLE_MODULE_KEYS.filter((m) => enabledModules.includes(m)).map((m) => (
                    <Badge key={m} variant="secondary">
                      {t(`nav.${m}`)}
                    </Badge>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
