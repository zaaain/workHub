import { ArrowLeft, Banknote, CheckCheck, RefreshCw, Trash2, Users, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';

import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Modal } from '@/components/common/Modal';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { notify } from '@/components/common/Toast';
import { PayslipPdfButton, PayslipView } from '@/pages/common/payroll/PayslipView';
import {
  useDeletePayrollRunMutation,
  useFinalizePayrollRunMutation,
  useGetPayrollRunQuery,
  usePayPayrollRunMutation,
  useRecalculatePayrollRunMutation,
} from '@/redux/containers/payroll/payrollApi';
import type { PayslipDto } from '@/types/contracts';
import { downloadCsv } from '@/utils/download';
import { formatMoney, formatPeriod } from '@/utils/format';

type Action = 'finalize' | 'pay' | 'delete' | null;

export default function PayrollRunPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data: run, isLoading, isError, error, refetch } = useGetPayrollRunQuery(id);
  const [recalc, recalcState] = useRecalculatePayrollRunMutation();
  const [finalize, finalizeState] = useFinalizePayrollRunMutation();
  const [pay, payState] = usePayPayrollRunMutation();
  const [remove, removeState] = useDeletePayrollRunMutation();
  const [action, setAction] = useState<Action>(null);
  const [open, setOpen] = useState<PayslipDto | null>(null);

  const columns = useMemo<DataTableColumn<PayslipDto>[]>(
    () => [
      {
        id: 'name',
        header: t('hr.employee'),
        accessor: (p) => p.employeeName,
        sortable: true,
        mobile: 'title',
        cell: (p) => (
          <span className="grid">
            <span>{p.employeeName}</span>
            <span className="text-xs text-muted-foreground">{p.designation}</span>
          </span>
        ),
      },
      {
        id: 'days',
        header: t('payroll.presentShort'),
        accessor: (p) => p.presentDays,
        align: 'end',
        cell: (p) => `${p.presentDays}/${p.workingDays}`,
      },
      { id: 'unpaid', header: t('payroll.unpaid'), accessor: (p) => p.unpaidDays, align: 'end' },
      {
        id: 'gross',
        header: t('payroll.gross'),
        accessor: (p) => p.gross,
        sortable: true,
        align: 'end',
        cell: (p) => <span dir="ltr">{formatMoney(p.gross)}</span>,
      },
      {
        id: 'deductions',
        header: t('payroll.deductions'),
        accessor: (p) => p.totalDeductions,
        align: 'end',
        cell: (p) => <span dir="ltr">{formatMoney(p.totalDeductions)}</span>,
      },
      {
        id: 'net',
        header: t('payroll.net'),
        accessor: (p) => p.net,
        sortable: true,
        align: 'end',
        mobile: 'subtitle',
        cell: (p) => <strong dir="ltr">{formatMoney(p.net)}</strong>,
      },
      {
        id: 'pdf',
        header: t('common.download'),
        accessor: () => '',
        align: 'end',
        cell: (p) => <PayslipPdfButton slip={p} />,
      },
    ],
    [t],
  );

  const back = (
    <Link
      to="/app/payroll"
      className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> {t('payroll.back')}
    </Link>
  );
  if (isError)
    return (
      <div className="grid gap-6">
        {back}
        <QueryError error={error} onRetry={() => void refetch()} />
      </div>
    );
  if (isLoading || !run)
    return (
      <div className="grid gap-6">
        {back}
        <Skeleton className="h-96" />
      </div>
    );

  const run$ = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      notify.success(message);
    } catch (e) {
      notify.apiError(e);
    }
  };

  return (
    <div className="grid gap-6">
      {back}
      <PageHeader
        title={t('payroll.runTitle', { period: formatPeriod(run.period) })}
        description={t(`payroll.statusHint.${run.status}`)}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={run.status} />
            <Button
              variant="outline"
              onClick={() => {
                downloadCsv(`payroll-${run.period}.csv`, [
                  ['Employee', 'Code', 'Bank account', 'Gross', 'Deductions', 'Net'],
                  ...run.payslips.map((p) => [
                    p.employeeName,
                    p.employeeCode,
                    p.bankAccount,
                    p.gross,
                    p.totalDeductions,
                    p.net,
                  ]),
                ]);
              }}
            >
              {t('common.exportCsv')}
            </Button>
            <Can permission="payroll:run">
              {run.status === 'draft' && (
                <>
                  <Button
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => {
                      setAction('delete');
                    }}
                  >
                    <Trash2 aria-hidden /> {t('common.delete')}
                  </Button>
                  <Button
                    variant="outline"
                    loading={recalcState.isLoading}
                    onClick={() =>
                      void run$(() => recalc(run.id).unwrap(), t('payroll.recalculated'))
                    }
                  >
                    <RefreshCw aria-hidden /> {t('payroll.recalculate')}
                  </Button>
                  <Button
                    onClick={() => {
                      setAction('finalize');
                    }}
                  >
                    <CheckCheck aria-hidden /> {t('payroll.finalize')}
                  </Button>
                </>
              )}
              {run.status === 'finalized' && (
                <Button
                  onClick={() => {
                    setAction('pay');
                  }}
                >
                  <Banknote aria-hidden /> {t('payroll.markPaid')}
                </Button>
              )}
            </Can>
          </div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('payroll.employees')} value={run.employees} icon={Users} />
        <StatCard label={t('payroll.gross')} value={formatMoney(run.gross)} icon={Wallet} />
        <StatCard
          label={t('payroll.deductions')}
          value={formatMoney(run.deductions)}
          icon={Wallet}
          tone="warning"
        />
        <StatCard
          label={t('payroll.net')}
          value={formatMoney(run.net)}
          icon={Banknote}
          tone="success"
        />
      </div>
      <DataTable
        data={run.payslips}
        columns={columns}
        getRowId={(p) => p.id}
        caption={t('payroll.payslips')}
        emptyTitle={t('payroll.empty')}
        onRowClick={setOpen}
      />
      <Modal
        open={open !== null}
        onOpenChange={(o) => {
          if (!o) setOpen(null);
        }}
        title={open ? `${open.employeeName} · ${open.employeeCode}` : ''}
        description={
          open ? `${open.designation} · ${t(`hr.departments.${open.department}`)}` : undefined
        }
        closeLabel={t('common.close')}
        size="lg"
        footer={
          open && <PayslipPdfButton slip={open} size="default" label={t('common.downloadPdf')} />
        }
      >
        {open && <PayslipView slip={open} />}
      </Modal>
      <ConfirmDialog
        open={action !== null}
        onOpenChange={(o) => {
          if (!o) setAction(null);
        }}
        title={
          action ? t(`payroll.confirm.${action}.title`, { period: formatPeriod(run.period) }) : ''
        }
        description={
          action ? t(`payroll.confirm.${action}.body`, { net: formatMoney(run.net) }) : ''
        }
        confirmLabel={action ? t(`payroll.confirm.${action}.cta`) : ''}
        cancelLabel={t('common.cancel')}
        destructive={action === 'delete'}
        loading={finalizeState.isLoading || payState.isLoading || removeState.isLoading}
        onConfirm={async () => {
          if (action === 'finalize')
            await run$(() => finalize(run.id).unwrap(), t('payroll.finalized'));
          if (action === 'pay') await run$(() => pay(run.id).unwrap(), t('payroll.paid'));
          if (action === 'delete') {
            await run$(() => remove(run.id).unwrap(), t('payroll.deleted'));
            void navigate('/app/payroll', { replace: true });
          }
        }}
      />
    </div>
  );
}
