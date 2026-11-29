import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, Download, Upload } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@/components/common/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { FilePicker } from '@/components/common/FilePicker';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { notify } from '@/components/common/Toast';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useGetAccountsQuery,
  useImportVouchersMutation,
} from '@/redux/containers/accounting/accountingApi';
import { importSchema, type ImportValues } from '@/schemas/accounting';
import { IMPORT_MAX_ROWS } from '@/types/contracts';
import { todayISO } from '@/utils/date';
import { downloadCsv } from '@/utils/download';
import { formatDate, formatMoney } from '@/utils/format';
import {
  parseCsv,
  parseStatement,
  type StatementIssue,
  type StatementRow,
} from '@/utils/statementImport';

import { AccountSelect } from './AccountSelect';

const TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'application/vnd.ms-excel',
] as const;

async function readRows(file: File): Promise<unknown[][]> {
  if (file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv')
    return parseCsv(await file.text());
  const { readSheet } = await import('read-excel-file/browser');
  return await readSheet(file);
}

export default function ImportPage() {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const { data: accounts = [] } = useGetAccountsQuery();
  const [importVouchers, { isLoading }] = useImportVouchersMutation();
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<{ rows: StatementRow[]; issues: StatementIssue[] } | null>(
    null,
  );
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<ImportValues>({
    resolver: zodResolver(importSchema),
    defaultValues: { accountId: '', counterAccountId: '' },
  });
  const cashAndBank = accounts.filter(
    (a) => a.type === 'asset' && (a.code === '010101' || a.code.startsWith('010102')),
  );
  const counter = accounts.filter((a) => !cashAndBank.some((c) => c.id === a.id));

  const onFile = async (file: File) => {
    try {
      const result = parseStatement(await readRows(file), todayISO());
      setFileName(file.name);
      setParsed(result);
    } catch {
      notify.error(t('accounting.import.unreadable'));
    }
  };

  const onSubmit = handleSubmit(async (v) => {
    if (!parsed?.rows.length) return;
    try {
      const res = await importVouchers({ ...v, rows: parsed.rows }).unwrap();
      notify.success(t('accounting.import.done', { count: res.created }));
      setParsed(null);
      setFileName(null);
      reset();
    } catch (e) {
      applyServerErrors(e, setError, ['accountId', 'counterAccountId']);
    }
  });

  const totalIn = parsed?.rows.reduce((s, r) => s + r.debit, 0) ?? 0;
  const totalOut = parsed?.rows.reduce((s, r) => s + r.credit, 0) ?? 0;
  const tooMany = (parsed?.rows.length ?? 0) > IMPORT_MAX_ROWS;

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('nav.importVouchers')}
        description={t('accounting.import.subtitle')}
        actions={
          <Button
            variant="outline"
            onClick={() => {
              downloadCsv('workhub-statement-sample.csv', [
                ['Date', 'Narration', 'DR (money in)', 'CR (money out)', 'Balance'],
                ['01/06/2026', 'Cash deposit', 150000, '', 150000],
                ['03/06/2026', 'Office rent June', '', 45000, 105000],
                ['05/06/2026', 'Payment from Indus Telecom', 80000, '', 185000],
              ]);
            }}
          >
            <Download aria-hidden /> {t('accounting.import.sample')}
          </Button>
        }
      />
      <form className="grid gap-6" onSubmit={(e) => void onSubmit(e)} noValidate>
        <FormAlert message={errors.root?.message} />
        <Card>
          <CardHeader>
            <CardTitle>{t('accounting.import.step1')}</CardTitle>
            <CardDescription>{t('accounting.import.step1Hint')}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t('accounting.import.account')}
              error={fieldError(errors.accountId?.message)}
            >
              <AccountSelect accounts={cashAndBank} {...register('accountId')} />
            </FormField>
            <FormField
              label={t('accounting.import.counter')}
              hint={t('accounting.import.counterHint')}
              error={fieldError(errors.counterAccountId?.message)}
            >
              <AccountSelect accounts={counter} {...register('counterAccountId')} />
            </FormField>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('accounting.import.step2')}</CardTitle>
            <CardDescription>{t('accounting.import.step2Hint')}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <FilePicker
              accept={TYPES}
              maxBytes={2 * 1024 * 1024}
              hint={t('accounting.import.fileHint')}
              onFile={(f) => void onFile(f)}
            />
            {parsed && (
              <div className="grid gap-3" data-testid="import-preview">
                <p className="text-sm">
                  <strong>{fileName}</strong>:{' '}
                  {t('accounting.import.found', { count: parsed.rows.length })} ·{' '}
                  <span dir="ltr">
                    {t('accounting.debit')} {formatMoney(totalIn)} · {t('accounting.credit')}{' '}
                    {formatMoney(totalOut)}
                  </span>
                </p>
                {parsed.issues.length > 0 && (
                  <div
                    role="alert"
                    className="rounded-lg border border-warning bg-warning/10 p-3 text-sm"
                  >
                    <p className="flex items-center gap-2 font-medium">
                      <AlertTriangle className="size-4" aria-hidden />{' '}
                      {t('accounting.import.skipped', { count: parsed.issues.length })}
                    </p>
                    <ul className="mt-1 list-disc ps-6 text-xs">
                      {parsed.issues.slice(0, 8).map((i) => (
                        <li key={i.line}>
                          {t('accounting.import.issue', {
                            line: i.line,
                            reason: t(`accounting.import.reasons.${i.message}`),
                          })}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {tooMany && (
                  <p role="alert" className="text-sm text-destructive">
                    {t('accounting.import.tooMany', { max: IMPORT_MAX_ROWS })}
                  </p>
                )}
                <div className="max-h-80 overflow-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-muted text-xs text-muted-foreground uppercase">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-start font-medium">
                          {t('common.date')}
                        </th>
                        <th scope="col" className="px-3 py-2 text-start font-medium">
                          {t('accounting.narration')}
                        </th>
                        <th scope="col" className="px-3 py-2 text-end font-medium">
                          {t('accounting.debit')}
                        </th>
                        <th scope="col" className="px-3 py-2 text-end font-medium">
                          {t('accounting.credit')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.rows.slice(0, 200).map((r, i) => (
                        <tr key={i} className="border-t">
                          <td className="px-3 py-1.5 whitespace-nowrap">{formatDate(r.date)}</td>
                          <td className="px-3 py-1.5">{r.narration}</td>
                          <td className="px-3 py-1.5 text-end tabular-nums" dir="ltr">
                            {r.debit ? formatMoney(r.debit) : ''}
                          </td>
                          <td className="px-3 py-1.5 text-end tabular-nums" dir="ltr">
                            {r.credit ? formatMoney(r.credit) : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link
            to="/app/accounting/vouchers"
            className="text-sm text-muted-foreground hover:underline"
          >
            {t('nav.vouchers')}
          </Link>
          <Button type="submit" loading={isLoading} disabled={!parsed?.rows.length || tooMany}>
            <Upload aria-hidden />{' '}
            {t('accounting.import.submit', { count: parsed?.rows.length ?? 0 })}
          </Button>
        </div>
      </form>
    </div>
  );
}
