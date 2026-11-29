import { FileDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';
import { notify } from '@/components/common/Toast';
import { useLetterhead } from '@/hooks/usePdfCompany';
import type { PayslipDto } from '@/types/contracts';
import { formatMoney, formatPeriod } from '@/utils/format';

/** Download a payslip as a branded PDF (jsPDF is loaded on first use). */
export function PayslipPdfButton({
  slip,
  size = 'sm',
  label,
}: {
  slip: PayslipDto;
  size?: 'sm' | 'default';
  label?: string;
}) {
  const { t } = useTranslation();
  const letterhead = useLetterhead();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size={size}
      variant="outline"
      loading={busy}
      aria-label={label ?? t('payroll.payslipPdf', { name: slip.employeeName })}
      onClick={(e) => {
        e.stopPropagation();
        setBusy(true);
        void import('@/utils/pdf/documents')
          .then(async (m) => m.payslipPdf(await letterhead(), slip))
          .catch(() => {
            notify.error(t('errors.server'));
          })
          .finally(() => {
            setBusy(false);
          });
      }}
    >
      <FileDown aria-hidden /> PDF
    </Button>
  );
}

/** On-screen payslip: attendance, earnings, deductions and net pay. */
export function PayslipView({ slip }: { slip: PayslipDto }) {
  const { t } = useTranslation();
  const line = (code: string) => t(`payroll.lines.${code}`, { defaultValue: code });
  return (
    <div className="grid gap-4 text-sm">
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-4">
        {(
          [
            [t('payroll.workingDays'), slip.workingDays],
            [t('payroll.present'), slip.presentDays],
            [t('payroll.paidLeave'), slip.leaveDays],
            [t('payroll.unpaid'), slip.unpaidDays],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="rounded-lg bg-muted p-2 text-center">
            <div className="text-lg font-semibold tabular-nums">{v}</div>
            <div className="text-xs text-muted-foreground">{k}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            [t('payroll.earnings'), slip.earnings, slip.gross, t('payroll.gross')],
            [
              t('payroll.deductions'),
              slip.deductions,
              slip.totalDeductions,
              t('payroll.totalDeductions'),
            ],
          ] as const
        ).map(([title, lines, total, totalLabel]) => (
          <div key={title} className="rounded-lg border">
            <div className="border-b px-3 py-2 font-medium">{title}</div>
            <dl className="grid gap-1 p-3">
              {lines.length === 0 && <span className="text-muted-foreground">—</span>}
              {lines.map((l) => (
                <div key={l.code} className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">{line(l.code)}</dt>
                  <dd className="tabular-nums" dir="ltr">
                    {formatMoney(l.amount)}
                  </dd>
                </div>
              ))}
              <div className="mt-1 flex justify-between gap-3 border-t pt-2 font-semibold">
                <dt>{totalLabel}</dt>
                <dd className="tabular-nums" dir="ltr">
                  {formatMoney(total)}
                </dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between rounded-lg bg-primary px-4 py-3 text-primary-foreground">
        <span className="font-medium">
          {t('payroll.net')} · {formatPeriod(slip.period)}
        </span>
        <span className="text-xl font-semibold tabular-nums" dir="ltr" data-testid="payslip-net">
          {formatMoney(slip.net)}
        </span>
      </div>
      {slip.lateCount > 0 && (
        <p className="text-xs text-muted-foreground">
          {t('payroll.lateNote', { count: slip.lateCount })}
        </p>
      )}
    </div>
  );
}
