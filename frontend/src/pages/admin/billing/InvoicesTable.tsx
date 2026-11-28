import { CheckCircle2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { notify } from '@/components/common/Toast';
import { usePayInvoiceMutation } from '@/redux/containers/admin/adminApi';
import type { InvoiceDto } from '@/types/contracts';
import { formatDate, formatMoney, formatPeriod } from '@/utils/format';

interface InvoicesTableProps {
  invoices: readonly InvoiceDto[];
  loading?: boolean;
  /** Hide the company column (on a company's own page). */
  showCompany?: boolean;
}

/** Invoice list with a "Mark as paid" action (needs `billing:write`). */
export function InvoicesTable({
  invoices,
  loading = false,
  showCompany = true,
}: InvoicesTableProps) {
  const { t } = useTranslation();
  const [paying, setPaying] = useState<InvoiceDto | null>(null);
  const [payInvoice, { isLoading }] = usePayInvoiceMutation();

  const columns = useMemo<DataTableColumn<InvoiceDto>[]>(() => {
    const cols: DataTableColumn<InvoiceDto>[] = [
      {
        id: 'period',
        header: t('admin.billing.period'),
        accessor: (i) => i.period,
        cell: (i) => formatPeriod(i.period),
        sortable: true,
        mobile: showCompany ? 'subtitle' : 'title',
      },
      {
        id: 'amount',
        header: t('admin.billing.amount'),
        accessor: (i) => i.amount,
        cell: (i) => formatMoney(i.amount),
        sortable: true,
        align: 'end',
      },
      {
        id: 'due',
        header: t('admin.billing.due'),
        accessor: (i) => i.dueDate,
        cell: (i) => formatDate(i.dueDate),
        sortable: true,
      },
      {
        id: 'status',
        header: t('admin.billing.status'),
        accessor: (i) => i.status,
        cell: (i) => <StatusBadge status={i.status} />,
        sortable: true,
      },
      {
        id: 'action',
        header: t('common.actions'),
        accessor: () => null,
        align: 'end',
        cell: (i) =>
          i.paidAt ? (
            <span className="text-xs text-muted-foreground">
              {t('admin.billing.paidOn', { date: formatDate(i.paidAt.slice(0, 10)) })}
            </span>
          ) : (
            <Can permission="billing:write" fallback={<span>—</span>}>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setPaying(i);
                }}
              >
                <CheckCircle2 aria-hidden /> {t('admin.billing.markPaid')}
              </Button>
            </Can>
          ),
      },
    ];
    if (showCompany) {
      cols.unshift({
        id: 'company',
        header: t('admin.billing.company'),
        accessor: (i) => i.companyName,
        sortable: true,
        mobile: 'title',
      });
    }
    return cols;
  }, [t, showCompany]);

  return (
    <>
      <DataTable
        data={invoices}
        columns={columns}
        getRowId={(i) => i.id}
        loading={loading}
        caption={t('admin.billing.invoices')}
        emptyTitle={t('admin.billing.empty')}
      />
      <ConfirmDialog
        open={paying !== null}
        onOpenChange={(open) => {
          if (!open) setPaying(null);
        }}
        title={t('admin.billing.markPaid')}
        description={
          paying
            ? t('admin.billing.markPaidConfirm', {
                company: paying.companyName,
                period: formatPeriod(paying.period),
                amount: formatMoney(paying.amount),
              })
            : ''
        }
        confirmLabel={t('admin.billing.markPaid')}
        cancelLabel={t('common.cancel')}
        loading={isLoading}
        onConfirm={async () => {
          if (!paying) return;
          try {
            await payInvoice(paying.id).unwrap();
            notify.success(t('admin.billing.paid'));
            setPaying(null);
          } catch (e) {
            notify.apiError(e);
          }
        }}
      />
    </>
  );
}
