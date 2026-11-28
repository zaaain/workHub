import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { StatCard } from '@/components/common/StatCard';
import { useGetInvoicesQuery } from '@/redux/containers/admin/adminApi';
import { INVOICE_STATUSES, type InvoiceStatus } from '@/types/contracts';
import { monthOf } from '@/utils/date';
import { formatMoney } from '@/utils/format';

import { InvoicesTable } from './InvoicesTable';

export default function BillingPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<InvoiceStatus | ''>('');
  // One query for everything; the status filter is applied locally so the totals stay complete.
  const { data, isLoading, isError, error, refetch } = useGetInvoicesQuery();

  const totals = useMemo(() => {
    const all = data ?? [];
    const sum = (list: typeof all) => list.reduce((s, i) => s + i.amount, 0);
    const thisMonth = monthOf();
    return {
      collected: sum(all.filter((i) => i.status === 'paid' && i.paidAt?.startsWith(thisMonth))),
      due: sum(all.filter((i) => i.status === 'due')),
      overdue: all.filter((i) => i.status === 'overdue'),
    };
  }, [data]);

  const rows = useMemo(
    () => (status ? (data ?? []).filter((i) => i.status === status) : (data ?? [])),
    [data, status],
  );

  return (
    <div className="grid gap-6">
      <PageHeader title={t('nav.billing')} description={t('admin.billing.subtitle')} />
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label={t('admin.billing.collected')}
              icon={CheckCircle2}
              tone="success"
              loading={isLoading}
              value={formatMoney(totals.collected)}
            />
            <StatCard
              label={t('admin.billing.dueTotal')}
              icon={Clock}
              tone="warning"
              loading={isLoading}
              value={formatMoney(totals.due)}
            />
            <StatCard
              label={t('admin.billing.overdueTotal')}
              icon={AlertTriangle}
              tone="destructive"
              loading={isLoading}
              value={formatMoney(totals.overdue.reduce((s, i) => s + i.amount, 0))}
              hint={t('admin.billing.overdueCount', { count: totals.overdue.length })}
            />
          </div>
          <div className="flex items-end gap-3">
            <label className="grid gap-1.5 text-sm font-medium">
              {t('admin.billing.status')}
              <NativeSelect
                className="w-48"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as InvoiceStatus | '');
                }}
              >
                <option value="">{t('common.all')}</option>
                {INVOICE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`status.${s}`)}
                  </option>
                ))}
              </NativeSelect>
            </label>
          </div>
          <InvoicesTable invoices={rows} loading={isLoading} />
        </>
      )}
    </div>
  );
}
