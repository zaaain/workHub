import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, Landmark, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { Card, CardContent } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { notify } from '@/components/common/Toast';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useCreateBankMutation,
  useGetBanksQuery,
} from '@/redux/containers/accounting/accountingApi';
import { bankSchema, type BankValues } from '@/schemas/accounting';
import { BANK_ACCOUNT_KINDS } from '@/types/contracts';
import { formatMoney } from '@/utils/format';

function BankForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [create, { isLoading }] = useCreateBankMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<BankValues>({
    resolver: zodResolver(bankSchema),
    defaultValues: {
      title: '',
      bankName: '',
      accountNumber: '',
      branch: '',
      kind: 'current',
      openingBalance: 0,
    },
  });
  const onSubmit = handleSubmit(async (raw) => {
    try {
      const b = await create(bankSchema.parse(raw)).unwrap();
      notify.success(t('accounting.bankCreated', { name: b.title }));
      onDone();
    } catch (e) {
      applyServerErrors(e, setError, ['title', 'bankName', 'accountNumber']);
    }
  });
  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label={t('accounting.bankTitle')}
          hint={t('accounting.bankTitleHint')}
          error={fieldError(errors.title?.message)}
        >
          <Input {...register('title')} />
        </FormField>
        <FormField label={t('accounting.bankName')} error={fieldError(errors.bankName?.message)}>
          <Input {...register('bankName')} />
        </FormField>
        <FormField
          label={t('accounting.accountNumber')}
          error={fieldError(errors.accountNumber?.message)}
        >
          <Input dir="ltr" {...register('accountNumber')} />
        </FormField>
        <FormField label={t('accounting.branch')} error={fieldError(errors.branch?.message)}>
          <Input {...register('branch')} />
        </FormField>
        <FormField label={t('accounting.bankKind')}>
          <NativeSelect {...register('kind')}>
            {BANK_ACCOUNT_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`accounting.bankKinds.${k}`)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField
          label={t('accounting.openingBalance')}
          error={fieldError(errors.openingBalance?.message)}
        >
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            dir="ltr"
            {...register('openingBalance', { valueAsNumber: true })}
          />
        </FormField>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={isLoading}>
          {t('accounting.addBank')}
        </Button>
      </div>
    </form>
  );
}

export default function BanksPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useGetBanksQuery();
  const [open, setOpen] = useState(false);
  const total = (data ?? []).reduce((s, b) => s + b.balance, 0);
  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('nav.banks')}
        description={t('accounting.banksSubtitle', { total: formatMoney(total) })}
        actions={
          <Can permission="accounting:write">
            <Button
              onClick={() => {
                setOpen(true);
              }}
            >
              <Plus aria-hidden /> {t('accounting.addBank')}
            </Button>
          </Can>
        }
      />
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Skeleton className="h-40" />
      ) : !data?.length ? (
        <EmptyState icon={Landmark} title={t('accounting.noBanks')} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((b) => (
            <Card key={b.id} data-testid="bank-card">
              <CardContent className="grid gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="grid">
                    <span className="font-semibold">{b.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {b.bankName}
                      {b.branch ? ` · ${b.branch}` : ''}
                    </span>
                  </div>
                  <Badge variant="secondary">{t(`accounting.bankKinds.${b.kind}`)}</Badge>
                </div>
                <span className="text-2xl font-semibold tabular-nums" dir="ltr">
                  {formatMoney(b.balance)}
                </span>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span dir="ltr">
                    {b.accountNumber} · {b.code}
                  </span>
                  <Link
                    to={`/app/accounting/reports?tab=ledger&account=${b.accountId}`}
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    <BookOpen className="size-3" aria-hidden /> {t('accounting.ledger')}
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t('accounting.addBank')}
        closeLabel={t('common.close')}
        size="lg"
      >
        {open && (
          <BankForm
            onDone={() => {
              setOpen(false);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
