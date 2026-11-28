import { Plus, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { toApiError } from '@/redux/api/errors';
import { useGetCompaniesQuery, type CompanyRow } from '@/redux/containers/admin/adminApi';

const STATUS_VARIANT = { active: 'success', trial: 'warning', suspended: 'destructive' } as const;

const columns: DataTableColumn<CompanyRow>[] = [
  { id: 'name', header: 'Company', accessor: (c) => c.name, sortable: true, mobile: 'title' },
  { id: 'slug', header: 'Slug', accessor: (c) => c.slug, mobile: 'subtitle' },
  {
    id: 'plan',
    header: 'Plan',
    accessor: (c) => c.plan,
    sortable: true,
    cell: (c) => <Badge variant="secondary">{c.plan}</Badge>,
  },
  {
    id: 'status',
    header: 'Status',
    accessor: (c) => c.status,
    sortable: true,
    cell: (c) => <Badge variant={STATUS_VARIANT[c.status]}>{c.status}</Badge>,
  },
  {
    id: 'modules',
    header: 'Modules',
    accessor: (c) => c.enabledModules.length,
    sortable: true,
    align: 'end',
  },
  {
    id: 'employees',
    header: 'Employees',
    accessor: (c) => c.employees,
    sortable: true,
    align: 'end',
  },
];

export default function CompaniesPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useGetCompaniesQuery();
  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('nav.companies')}
        description="Companies registered on the platform."
        actions={
          <Can permission="companies:write">
            <Button>
              <Plus aria-hidden /> Register company
            </Button>
          </Can>
        }
      />
      {isError ? (
        <EmptyState
          title={toApiError(error).message}
          description={`Error ${toApiError(error).status}`}
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              <RotateCcw aria-hidden /> {t('common.retry')}
            </Button>
          }
        />
      ) : (
        <DataTable
          data={data ?? []}
          columns={columns}
          getRowId={(c) => c.id}
          loading={isLoading}
          caption={t('nav.companies')}
        />
      )}
    </div>
  );
}
