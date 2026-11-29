import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Avatar } from '@/components/common/Avatar';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Input } from '@/components/common/Input';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useGetEmployeesQuery } from '@/redux/containers/hr/hrApi';
import { DEPARTMENTS, type Department, type EmployeeDto } from '@/types/contracts';
import { formatDate, formatMoney } from '@/utils/format';

export default function EmployeesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useGetEmployeesQuery();
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState<Department | ''>('');

  const columns = useMemo<DataTableColumn<EmployeeDto>[]>(
    () => [
      {
        id: 'name',
        header: t('hr.employee'),
        accessor: (e) => e.name,
        sortable: true,
        mobile: 'title',
        cell: (e) => (
          <span className="inline-flex items-center gap-2">
            <Avatar name={e.name} className="size-7 text-xs" />
            <span className="grid">
              <span>{e.name}</span>
              <span className="text-xs text-muted-foreground" dir="ltr">
                {e.employeeCode}
              </span>
            </span>
          </span>
        ),
      },
      {
        id: 'designation',
        header: t('hr.designation'),
        accessor: (e) => e.designation,
        sortable: true,
        mobile: 'subtitle',
      },
      {
        id: 'department',
        header: t('hr.department'),
        accessor: (e) => t(`hr.departments.${e.department}`),
        sortable: true,
      },
      {
        id: 'joining',
        header: t('hr.joiningDate'),
        accessor: (e) => e.joiningDate,
        sortable: true,
        cell: (e) => formatDate(e.joiningDate),
      },
      {
        id: 'salary',
        header: t('hr.basicSalary'),
        accessor: (e) => e.basicSalary,
        sortable: true,
        align: 'end',
        cell: (e) => <span dir="ltr">{formatMoney(e.basicSalary)}</span>,
      },
      {
        id: 'status',
        header: t('company.users.status'),
        accessor: (e) => e.status,
        cell: (e) => <StatusBadge status={e.status} />,
      },
    ],
    [t],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (e) =>
        (!department || e.department === department) &&
        (!q ||
          e.name.toLowerCase().includes(q) ||
          e.employeeCode.toLowerCase().includes(q) ||
          e.designation.toLowerCase().includes(q)),
    );
  }, [data, query, department]);

  return (
    <div className="grid gap-6">
      <PageHeader title={t('nav.employees')} description={t('hr.subtitle')} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative max-w-sm flex-1">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            className="ps-9"
            placeholder={t('hr.search')}
            aria-label={t('hr.search')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
          />
        </div>
        <div className="sm:w-56">
          <NativeSelect
            aria-label={t('hr.department')}
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value as Department | '');
            }}
          >
            <option value="">{t('hr.allDepartments')}</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {t(`hr.departments.${d}`)}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          getRowId={(e) => e.userId}
          loading={isLoading}
          caption={t('nav.employees')}
          emptyTitle={t('hr.empty')}
          onRowClick={(e) => {
            void navigate(`/app/hr/${e.userId}`);
          }}
        />
      )}
    </div>
  );
}
