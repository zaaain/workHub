import { Check, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { DecisionDialog } from '@/components/common/DecisionDialog';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { StatusBadge } from '@/components/common/StatusBadge';
import { notify } from '@/components/common/Toast';
import { useAuth } from '@/hooks/useAuth';
import { useDecideLeaveMutation, useGetLeaveRequestsQuery } from '@/redux/containers/hr/hrApi';
import { LEAVE_STATUSES, type LeaveRequestDto, type LeaveStatus } from '@/types/contracts';
import { formatDate } from '@/utils/format';

interface Target {
  leave: LeaveRequestDto;
  decision: 'approve' | 'reject';
}

export default function LeaveRequestsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [status, setStatus] = useState<LeaveStatus | ''>('pending');
  const { data, isLoading, isError, error, refetch } = useGetLeaveRequestsQuery(
    status || undefined,
  );
  const [decide, { isLoading: deciding }] = useDecideLeaveMutation();
  const [target, setTarget] = useState<Target | null>(null);

  const columns = useMemo<DataTableColumn<LeaveRequestDto>[]>(
    () => [
      {
        id: 'name',
        header: t('hr.employee'),
        accessor: (l) => l.userName,
        sortable: true,
        mobile: 'title',
      },
      {
        id: 'type',
        header: t('leave.type'),
        accessor: (l) => t(`leave.types.${l.type}`),
        mobile: 'subtitle',
      },
      {
        id: 'dates',
        header: t('leave.dates'),
        accessor: (l) => l.from,
        sortable: true,
        cell: (l) => (
          <span>
            {formatDate(l.from)}
            {l.to !== l.from && <> – {formatDate(l.to)}</>}{' '}
            <span className="text-muted-foreground">({t('leave.days', { count: l.days })})</span>
          </span>
        ),
      },
      {
        id: 'reason',
        header: t('leave.reason'),
        accessor: (l) => l.reason,
        cell: (l) => <span className="line-clamp-2 max-w-xs">{l.reason}</span>,
      },
      {
        id: 'status',
        header: t('company.users.status'),
        accessor: (l) => l.status,
        cell: (l) => <StatusBadge status={l.status} />,
      },
      {
        id: 'actions',
        header: t('common.actions'),
        accessor: () => '',
        align: 'end',
        cell: (l) =>
          l.status === 'pending' && l.userId !== user?.id ? (
            <Can permission="leave:approve">
              <span className="inline-flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={t('common.reject')}
                  onClick={(e) => {
                    e.stopPropagation();
                    setTarget({ leave: l, decision: 'reject' });
                  }}
                >
                  <X aria-hidden />
                </Button>
                <Button
                  size="sm"
                  aria-label={t('common.approve')}
                  onClick={(e) => {
                    e.stopPropagation();
                    setTarget({ leave: l, decision: 'approve' });
                  }}
                >
                  <Check aria-hidden /> {t('common.approve')}
                </Button>
              </span>
            </Can>
          ) : (
            (l.decidedBy ?? '')
          ),
      },
    ],
    [t, user?.id],
  );

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('nav.leaveRequests')}
        description={t('leave.hrSubtitle')}
        actions={
          <NativeSelect
            aria-label={t('company.users.status')}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as LeaveStatus | '');
            }}
          >
            <option value="">{t('common.all')}</option>
            {LEAVE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </NativeSelect>
        }
      />
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          data={data ?? []}
          columns={columns}
          getRowId={(l) => l.id}
          loading={isLoading}
          caption={t('nav.leaveRequests')}
          emptyTitle={t('leave.empty')}
        />
      )}
      <DecisionDialog
        decision={target?.decision ?? null}
        title={
          target
            ? t(target.decision === 'approve' ? 'leave.approveTitle' : 'leave.rejectTitle', {
                name: target.leave.userName,
                count: target.leave.days,
              })
            : ''
        }
        loading={deciding}
        onClose={() => {
          setTarget(null);
        }}
        onSubmit={async (note) => {
          if (!target) return;
          await decide({
            id: target.leave.id,
            body: { decision: target.decision, ...(note ? { note } : {}) },
          }).unwrap();
          notify.success(t(target.decision === 'approve' ? 'leave.approved' : 'leave.rejected'));
          setTarget(null);
        }}
      />
    </div>
  );
}
