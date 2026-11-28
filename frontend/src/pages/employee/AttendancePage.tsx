import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Input } from '@/components/common/Input';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useGetMyAttendanceQuery } from '@/redux/containers/attendance/attendanceApi';
import { useGetMyDashboardQuery } from '@/redux/containers/dashboard/dashboardApi';
import type { AttendanceRecordDto } from '@/types/contracts';
import { monthOf } from '@/utils/date';
import { formatDate, formatMinutes, formatTime } from '@/utils/format';

import { CheckInCard } from './CheckInCard';

/** The employee's own attendance: today's check-in plus a month of history. */
export default function MyAttendancePage() {
  const { t } = useTranslation();
  const thisMonth = monthOf();
  const [month, setMonth] = useState(thisMonth);
  const today = useGetMyDashboardQuery();
  const { data, isFetching, isError, error, refetch } = useGetMyAttendanceQuery(month);

  const columns = useMemo<DataTableColumn<AttendanceRecordDto>[]>(
    () => [
      {
        id: 'date',
        header: t('attendance.date'),
        accessor: (r) => r.date,
        cell: (r) => formatDate(r.date),
        sortable: true,
        mobile: 'title',
      },
      {
        id: 'checkIn',
        header: t('attendance.checkInAt'),
        accessor: (r) => r.checkIn ?? '',
        cell: (r) => formatTime(r.checkIn),
      },
      {
        id: 'checkOut',
        header: t('attendance.checkOutAt'),
        accessor: (r) => r.checkOut ?? '',
        cell: (r) => formatTime(r.checkOut),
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

  return (
    <div className="grid gap-6">
      <PageHeader title={t('nav.attendance')} description={t('employee.attendance.subtitle')} />
      <div className="max-w-md">
        <CheckInCard today={today.data?.today} loading={today.isLoading} />
      </div>
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-lg font-semibold">{t('employee.attendance.history')}</h2>
        <label className="grid gap-1.5 text-sm font-medium">
          {t('employee.attendance.month')}
          <Input
            type="month"
            className="w-44"
            max={thisMonth}
            value={month}
            onChange={(e) => {
              if (e.target.value) setMonth(e.target.value);
            }}
          />
        </label>
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          data={data ?? []}
          columns={columns}
          getRowId={(r) => r.id}
          loading={isFetching}
          caption={t('employee.attendance.history')}
          emptyTitle={t('employee.attendance.empty')}
        />
      )}
    </div>
  );
}
