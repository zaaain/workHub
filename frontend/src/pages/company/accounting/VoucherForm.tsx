import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Plus, Trash2, XCircle } from 'lucide-react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { NativeSelect } from '@/components/common/NativeSelect';
import { notify } from '@/components/common/Toast';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import { useCreateVoucherMutation } from '@/redux/containers/accounting/accountingApi';
import {
  voucherSchema,
  voucherTotals,
  type VoucherOutput,
  type VoucherValues,
} from '@/schemas/accounting';
import { VOUCHER_TYPES, type AccountDto } from '@/types/contracts';
import { cn } from '@/utils/cn';
import { todayISO } from '@/utils/date';
import { formatMoney } from '@/utils/format';

import { AccountSelect } from './AccountSelect';

const emptyLine = { accountId: '', debit: Number.NaN, credit: Number.NaN, memo: '' };

/** Double-entry voucher with any number of lines; shows live totals and whether it balances. */
export function VoucherForm({
  accounts,
  onDone,
}: {
  accounts: readonly AccountDto[];
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [create, { isLoading }] = useCreateVoucherMutation();
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<VoucherValues, unknown, VoucherOutput>({
    resolver: zodResolver(voucherSchema),
    defaultValues: {
      type: 'journal',
      date: todayISO(),
      narration: '',
      reference: '',
      lines: [emptyLine, emptyLine],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'lines' });
  const lines = useWatch({ control, name: 'lines' });
  const totals = voucherTotals(lines);

  const onSubmit = handleSubmit(async (v) => {
    try {
      const voucher = await create({
        type: v.type,
        date: v.date,
        narration: v.narration,
        ...(v.reference ? { reference: v.reference } : {}),
        lines: v.lines.map((l) => ({
          accountId: l.accountId,
          debit: l.debit,
          credit: l.credit,
          ...(l.memo ? { memo: l.memo } : {}),
        })),
      }).unwrap();
      notify.success(t('accounting.voucherPosted', { number: voucher.number }));
      onDone();
    } catch (e) {
      applyServerErrors(e, setError, ['date', 'narration', 'lines']);
    }
  });

  const linesError = errors.lines?.message ?? errors.lines?.root?.message;
  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <div className="grid gap-4 sm:grid-cols-4">
        <FormField label={t('accounting.voucherType')}>
          <NativeSelect {...register('type')}>
            {VOUCHER_TYPES.map((v) => (
              <option key={v} value={v}>
                {t(`accounting.voucherTypes.${v}`)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label={t('common.date')} error={fieldError(errors.date?.message)}>
          <Input type="date" dir="ltr" max={todayISO()} {...register('date')} />
        </FormField>
        <FormField
          label={t('accounting.reference')}
          hint={t('common.optional')}
          error={fieldError(errors.reference?.message)}
          className="sm:col-span-2"
        >
          <Input {...register('reference')} />
        </FormField>
      </div>
      <FormField label={t('accounting.narration')} error={fieldError(errors.narration?.message)}>
        <Input {...register('narration')} />
      </FormField>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">{t('accounting.lines')}</legend>
        <div className="hidden gap-2 px-1 text-xs text-muted-foreground uppercase sm:grid sm:grid-cols-[1fr_7rem_7rem_2.5rem]">
          <span>{t('accounting.account')}</span>
          <span className="text-end">{t('accounting.debit')}</span>
          <span className="text-end">{t('accounting.credit')}</span>
          <span />
        </div>
        {fields.map((f, i) => {
          const le = errors.lines?.[i];
          return (
            <div
              key={f.id}
              className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_7rem_7rem_2.5rem] sm:border-0 sm:p-0"
              data-testid="voucher-line"
            >
              <div className="grid gap-1">
                <AccountSelect
                  accounts={accounts}
                  aria-label={t('accounting.lineAccount', { n: i + 1 })}
                  aria-invalid={Boolean(le?.accountId) || undefined}
                  {...register(`lines.${i}.accountId`)}
                />
                <Input
                  placeholder={t('accounting.memo')}
                  aria-label={t('accounting.lineMemo', { n: i + 1 })}
                  className="h-8 text-xs"
                  {...register(`lines.${i}.memo`)}
                />
                {le?.accountId?.message && (
                  <span role="alert" className="text-xs text-destructive">
                    {fieldError(le.accountId.message)}
                  </span>
                )}
              </div>
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                dir="ltr"
                className="text-end"
                placeholder="0.00"
                aria-label={t('accounting.lineDebit', { n: i + 1 })}
                {...register(`lines.${i}.debit`, { valueAsNumber: true })}
              />
              <div className="grid gap-1">
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  dir="ltr"
                  className="text-end"
                  placeholder="0.00"
                  aria-label={t('accounting.lineCredit', { n: i + 1 })}
                  {...register(`lines.${i}.credit`, { valueAsNumber: true })}
                />
                {le?.credit?.message && (
                  <span role="alert" className="text-xs text-destructive">
                    {fieldError(le.credit.message)}
                  </span>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={fields.length <= 2}
                aria-label={t('accounting.removeLine', { n: i + 1 })}
                onClick={() => {
                  remove(i);
                }}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          );
        })}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => {
            append(emptyLine);
          }}
          disabled={fields.length >= 50}
        >
          <Plus aria-hidden /> {t('accounting.addLine')}
        </Button>
      </fieldset>
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 rounded-lg p-3 text-sm',
          totals.balanced ? 'bg-success/10' : 'bg-muted',
        )}
        data-testid="voucher-totals"
      >
        <span className="flex items-center gap-2 font-medium">
          {totals.balanced ? (
            <CheckCircle2 className="size-4 text-success" aria-hidden />
          ) : (
            <XCircle className="size-4 text-muted-foreground" aria-hidden />
          )}
          {totals.balanced
            ? t('accounting.balanced')
            : t('accounting.difference', {
                amount: formatMoney(Math.abs(totals.debit - totals.credit)),
              })}
        </span>
        <span className="tabular-nums" dir="ltr">
          {t('accounting.debit')} {formatMoney(totals.debit)} · {t('accounting.credit')}{' '}
          {formatMoney(totals.credit)}
        </span>
      </div>
      {linesError && (
        <p role="alert" className="text-sm text-destructive">
          {fieldError(linesError)}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={isLoading}>
          {t('accounting.postVoucher')}
        </Button>
      </div>
    </form>
  );
}
