import { Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Card, CardContent } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PayslipPdfButton, PayslipView } from '@/pages/common/payroll/PayslipView';
import { useGetMyPayslipsQuery } from '@/redux/containers/payroll/payrollApi';
import type { PayslipDto } from '@/types/contracts';
import { formatMoney, formatPeriod } from '@/utils/format';

export default function PayslipsPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useGetMyPayslipsQuery();
  const [open, setOpen] = useState<PayslipDto | null>(null);
  return (
    <div className="grid gap-6">
      <PageHeader title={t('nav.payslips')} description={t('payroll.mySubtitle')} />
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Skeleton className="h-32" />
      ) : !data?.length ? (
        <EmptyState icon={Wallet} title={t('payroll.noPayslips')} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((p) => (
            <Card
              key={p.id}
              className="cursor-pointer transition-colors hover:bg-muted/40"
              data-testid="payslip-card"
            >
              <CardContent className="grid gap-3">
                <button
                  type="button"
                  className="grid gap-1 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => {
                    setOpen(p);
                  }}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{formatPeriod(p.period)}</span>
                    <StatusBadge status={p.status} />
                  </span>
                  <span className="text-2xl font-semibold tabular-nums" dir="ltr">
                    {formatMoney(p.net)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t('payroll.grossLine', {
                      gross: formatMoney(p.gross),
                      deductions: formatMoney(p.totalDeductions),
                    })}
                  </span>
                </button>
                <div>
                  <PayslipPdfButton slip={p} label={t('common.downloadPdf')} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <Modal
        open={open !== null}
        onOpenChange={(o) => {
          if (!o) setOpen(null);
        }}
        title={open ? t('payroll.payslipFor', { period: formatPeriod(open.period) }) : ''}
        closeLabel={t('common.close')}
        size="lg"
        footer={
          open && <PayslipPdfButton slip={open} size="default" label={t('common.downloadPdf')} />
        }
      >
        {open && <PayslipView slip={open} />}
      </Modal>
    </div>
  );
}
