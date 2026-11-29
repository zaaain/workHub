import { Check, Inbox, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { DecisionDialog } from '@/components/common/DecisionDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ModuleRequestCard } from '@/components/common/ModuleRequestCard';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { notify } from '@/components/common/Toast';
import {
  useDecideModuleRequestMutation,
  useGetModuleRequestsQuery,
} from '@/redux/containers/catalog/catalogApi';
import {
  MODULE_REQUEST_STATUSES,
  type ModuleRequestDto,
  type ModuleRequestStatus,
} from '@/types/contracts';
import { formatMoney } from '@/utils/format';

interface Target {
  request: ModuleRequestDto;
  decision: 'approve' | 'reject';
}

export default function ModuleRequestsPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<ModuleRequestStatus | ''>('pending');
  const { data, isLoading, isError, error, refetch } = useGetModuleRequestsQuery(
    status || undefined,
  );
  const [decide, { isLoading: deciding }] = useDecideModuleRequestMutation();
  const [target, setTarget] = useState<Target | null>(null);

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('nav.requests')}
        description={t('catalog.requestsSubtitle')}
        actions={
          <NativeSelect
            aria-label={t('catalog.status')}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ModuleRequestStatus | '');
            }}
          >
            <option value="">{t('common.all')}</option>
            {MODULE_REQUEST_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </NativeSelect>
        }
      />
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : !data?.length ? (
        <EmptyState icon={Inbox} title={t('catalog.noRequests')} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.map((r) => (
            <ModuleRequestCard
              key={r.id}
              request={r}
              title={
                <Link to={`/admin/companies/${r.companyId}`} className="hover:underline">
                  {r.companyName}
                </Link>
              }
              actions={
                r.status === 'pending' && (
                  <Can permission="modules:manage">
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setTarget({ request: r, decision: 'reject' });
                        }}
                      >
                        <X aria-hidden /> {t('common.reject')}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          setTarget({ request: r, decision: 'approve' });
                        }}
                      >
                        <Check aria-hidden /> {t('common.approve')}
                      </Button>
                    </div>
                  </Can>
                )
              }
            />
          ))}
        </div>
      )}
      <DecisionDialog
        decision={target?.decision ?? null}
        title={
          target
            ? t(target.decision === 'approve' ? 'catalog.approveTitle' : 'catalog.rejectTitle', {
                company: target.request.companyName,
              })
            : ''
        }
        {...(target?.decision === 'approve'
          ? {
              description: t('catalog.approveBody', {
                fee: formatMoney(target.request.monthlyFee),
              }),
            }
          : {})}
        loading={deciding}
        onClose={() => {
          setTarget(null);
        }}
        onSubmit={async (note) => {
          if (!target) return;
          await decide({
            id: target.request.id,
            body: { decision: target.decision, ...(note ? { note } : {}) },
          }).unwrap();
          notify.success(
            t(target.decision === 'approve' ? 'catalog.approved' : 'catalog.rejected'),
          );
          setTarget(null);
        }}
      />
    </div>
  );
}
