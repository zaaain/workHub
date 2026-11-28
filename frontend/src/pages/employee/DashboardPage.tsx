import { CalendarCheck, CalendarX, Clock, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';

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
import { useAuth } from '@/hooks/useAuth';
import { useModuleEnabled } from '@/hooks/useTenant';
import { useGetMyDashboardQuery } from '@/redux/containers/dashboard/dashboardApi';
import { formatDayShort, formatMinutes } from '@/utils/format';

import { CheckInCard } from './CheckInCard';

export default function EmployeeDashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const attendanceOn = useModuleEnabled('attendance');
  const { data, isLoading, isError, error, refetch } = useGetMyDashboardQuery();

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('dashboard.welcome', { name: user?.name.split(' ')[0] ?? '' })}
        description={t('employee.dashboard.subtitle')}
      />
      {!attendanceOn ? (
        <EmptyState title={t('company.dashboard.attendanceOff')} />
      ) : isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <CheckInCard today={data?.today} loading={isLoading} />
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
              <StatCard
                label={t('employee.dashboard.present')}
                icon={CalendarCheck}
                tone="success"
                loading={isLoading}
                value={data?.month.present ?? 0}
              />
              <StatCard
                label={t('employee.dashboard.late')}
                icon={Clock}
                tone="warning"
                loading={isLoading}
                value={data?.month.late ?? 0}
              />
              <StatCard
                label={t('employee.dashboard.absent')}
                icon={CalendarX}
                tone="destructive"
                loading={isLoading}
                value={data?.month.absent ?? 0}
                hint={data && t('employee.dashboard.leave', { count: data.month.leave })}
              />
              <StatCard
                label={t('employee.dashboard.hours')}
                icon={Timer}
                loading={isLoading}
                value={formatMinutes(data?.month.minutesWorked ?? 0)}
              />
            </div>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>{t('employee.dashboard.week')}</CardTitle>
              <CardDescription>{t('employee.dashboard.weekHint')}</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading || !data ? (
                <Skeleton className="h-48 w-full" />
              ) : (
                <BarChart
                  title={t('employee.dashboard.week')}
                  formatValue={formatMinutes}
                  series={[{ key: 'minutes', label: t('attendance.worked'), color: 'primary' }]}
                  data={data.last7Days.map((d) => ({
                    label: formatDayShort(d.date),
                    values: { minutes: d.minutesWorked },
                  }))}
                />
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
