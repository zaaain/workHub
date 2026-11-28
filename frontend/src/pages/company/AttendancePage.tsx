import { Clock, UserCheck, UserX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { Input } from '@/components/common/Input';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useGetCompanyAttendanceQuery } from '@/redux/containers/attendance/attendanceApi';
import type { AttendanceRecordDto } from '@/types/contracts';
import { isWeekend, todayISO } from '@/utils/date';
import { formatMinutes, formatTime } from '@/utils/format';

/** Company-wide attendance for one day (admins / HR). */
export default function CompanyAttendancePage() {
  const { t } = useTranslation();
  const today = todayISO();
  const [date, setDate] = useState(today);
  const { data, isFetching, isError, error, refetch } = useGetCompanyAttendanceQuery(date);

  const columns = useMemo<DataTableColumn<AttendanceRecordDto>[]>(
    () => [
      {
        id: 'name',
        header: t('company.attendance.employee'),
        accessor: (r) => r.userName,
        sortable: true,
        mobile: 'title',
      },
      {
        id: 'checkIn',
        header: t('attendance.checkInAt'),
        accessor: (r) => r.checkIn ?? '',
        cell: (r) => formatTime(r.checkIn),
        sortable: true,
      },
      {
        id: 'checkOut',
        header: t('attendance.checkOutAt'),
        accessor: (r) => r.checkOut ?? '',
        cell: (r) => formatTime(r.checkOut),
        sortable: true,
      },
      {
        id: 'worked',
        header: t('attendance.worked'),
        accessor: (r) => r.minutesWorked,
        cell: (r) => (r.minutesWorked ? formatMinutes(r.minutesWorked) : '—'),
        sortable: true,
        align: 'end',
      },
      {
        id: 'status',
        header: t('company.users.status'),
        accessor: (r) => r.status,
        cell: (r) => <StatusBadge status={r.status} />,
        sortable: true,
        mobile: 'subtitle',
      },
    ],
    [t],
  );

  const count = (s: string) => (data ?? []).filter((r) => r.status === s).length;

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('nav.attendance')}
        description={t('company.attendance.subtitle')}
        actions={
          <label className="grid gap-1.5 text-sm font-medium">
            {t('company.attendance.date')}
            <Input
              type="date"
              className="w-44"
              max={today}
              value={date}
              onChange={(e) => {
                if (e.target.value) setDate(e.target.value);
              }}
            />
          </label>
        }
      />
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isWeekend(date) ? (
        <EmptyState title={t('company.attendance.weekend')} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label={t('status.present')}
              icon={UserCheck}
              tone="success"
              value={count('present')}
              loading={isFetching}
            />
            <StatCard
              label={t('status.late')}
              icon={Clock}
              tone="warning"
              value={count('late')}
              loading={isFetching}
            />
            <StatCard
              label={t('status.absent')}
              icon={UserX}
              tone="destructive"
              value={count('absent')}
              loading={isFetching}
              hint={t('company.attendance.leaveCount', { count: count('leave') })}
            />
          </div>
          <DataTable
            data={data ?? []}
            columns={columns}
            getRowId={(r) => r.id}
            loading={isFetching}
            caption={t('nav.attendance')}
            emptyTitle={t('company.attendance.empty')}
          />
        </>
      )}
    </div>
  );
}
