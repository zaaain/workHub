import { Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Input } from '@/components/common/Input';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useGetCompaniesQuery } from '@/redux/containers/admin/adminApi';
import type { AdminCompanyDto } from '@/types/contracts';
import { formatDate, formatMoney } from '@/utils/format';

export default function CompaniesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const { data, isLoading, isError, error, refetch } = useGetCompaniesQuery();

  const columns = useMemo<DataTableColumn<AdminCompanyDto>[]>(
    () => [
      {
        id: 'name',
        header: t('admin.companies.name'),
        accessor: (c) => c.name,
        sortable: true,
        mobile: 'title',
      },
      {
        id: 'status',
        header: t('admin.companies.status'),
        accessor: (c) => c.status,
        sortable: true,
        cell: (c) => <StatusBadge status={c.status} />,
      },
      {
        id: 'modules',
        header: t('admin.companies.modules'),
        accessor: (c) => c.enabledModules.length - 1,
        sortable: true,
        align: 'end',
      },
      {
        id: 'users',
        header: t('admin.companies.users'),
        accessor: (c) => c.users,
        sortable: true,
        align: 'end',
      },
      {
        id: 'fee',
        header: t('admin.companies.fee'),
        accessor: (c) => c.monthlyFee,
        cell: (c) => formatMoney(c.monthlyFee),
        sortable: true,
        align: 'end',
      },
      {
        id: 'billing',
        header: t('admin.companies.billing'),
        accessor: (c) => c.billingStatus,
        sortable: true,
        cell: (c) => <StatusBadge status={c.billingStatus} />,
      },
      {
        id: 'created',
        header: t('admin.companies.created'),
        accessor: (c) => c.createdAt,
        cell: (c) => formatDate(c.createdAt),
        sortable: true,
        mobile: 'subtitle',
      },
    ],
    [t],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !data) return data ?? [];
    return data.filter((c) => c.name.toLowerCase().includes(q) || c.slug.includes(q));
  }, [data, query]);

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('nav.companies')}
        description={t('admin.companies.subtitle')}
        actions={
          <Can permission="companies:write">
            <Button asChild>
              <Link to="/admin/companies/new">
                <Plus aria-hidden /> {t('admin.companies.register')}
              </Link>
            </Button>
          </Can>
        }
      />
      <div className="relative max-w-sm">
        <Search
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          className="ps-9"
          placeholder={t('admin.companies.search')}
          aria-label={t('admin.companies.search')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          getRowId={(c) => c.id}
          loading={isLoading}
          caption={t('nav.companies')}
          emptyTitle={t('admin.companies.empty')}
          onRowClick={(c) => void navigate(`/admin/companies/${c.id}`)}
        />
      )}
    </div>
  );
}
