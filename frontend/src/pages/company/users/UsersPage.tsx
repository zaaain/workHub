import { Pencil, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Input } from '@/components/common/Input';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useAuth, useHasPermission } from '@/hooks/useAuth';
import { useGetUsersQuery } from '@/redux/containers/users/usersApi';
import type { CompanyUserDto } from '@/types/contracts';
import { formatDate } from '@/utils/format';

import { UserFormModal } from './UserFormModal';

export default function UsersPage() {
  const { t } = useTranslation();
  const { user: me } = useAuth();
  const canWrite = useHasPermission('users:write');
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<CompanyUserDto | 'new' | null>(null);
  const { data, isLoading, isError, error, refetch } = useGetUsersQuery();

  const columns = useMemo<DataTableColumn<CompanyUserDto>[]>(
    () => [
      {
        id: 'name',
        header: t('company.users.name'),
        accessor: (u) => u.name,
        sortable: true,
        mobile: 'title',
        cell: (u) => (
          <span className="inline-flex items-center gap-2">
            <Avatar name={u.name} className="size-7 text-xs" />
            {u.name}
          </span>
        ),
      },
      {
        id: 'email',
        header: t('company.users.email'),
        accessor: (u) => u.email,
        sortable: true,
        mobile: 'subtitle',
      },
      {
        id: 'role',
        header: t('company.users.role'),
        accessor: (u) => t(`roles.${u.role}`),
        sortable: true,
      },
      {
        id: 'status',
        header: t('company.users.status'),
        accessor: (u) => u.status,
        sortable: true,
        cell: (u) => <StatusBadge status={u.status} />,
      },
      {
        id: 'joined',
        header: t('company.users.joined'),
        accessor: (u) => u.createdAt,
        cell: (u) => formatDate(u.createdAt),
        sortable: true,
      },
    ],
    [t],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data ?? [];
    return (data ?? []).filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    );
  }, [data, query]);

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('nav.team')}
        description={t('company.users.subtitle')}
        actions={
          <Can permission="users:write">
            <Button
              onClick={() => {
                setTarget('new');
              }}
            >
              <Plus aria-hidden /> {t('company.users.add')}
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
          placeholder={t('company.users.search')}
          aria-label={t('company.users.search')}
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
          getRowId={(u) => u.id}
          loading={isLoading}
          caption={t('nav.team')}
          emptyTitle={t('company.users.empty')}
          {...(canWrite ? { onRowClick: setTarget } : {})}
        />
      )}
      {canWrite && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Pencil className="size-3" aria-hidden /> {t('company.users.editHint')}
        </p>
      )}
      <UserFormModal
        target={target}
        currentUserId={me?.id}
        onClose={() => {
          setTarget(null);
        }}
      />
    </div>
  );
}
