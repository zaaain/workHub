import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { notify } from '@/components/common/Toast';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useCancelLeaveMutation,
  useGetMyLeaveBalanceQuery,
  useGetMyLeaveQuery,
  useRequestLeaveMutation,
} from '@/redux/containers/hr/hrApi';
import { leaveRequestSchema, type LeaveRequestValues } from '@/schemas/hr';
import { LEAVE_TYPES, type LeaveRequestDto } from '@/types/contracts';
import { addDays, todayISO } from '@/utils/date';
import { formatDate } from '@/utils/format';

function RequestForm() {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [send, { isLoading }] = useRequestLeaveMutation();
  const tomorrow = addDays(todayISO(), 1);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<LeaveRequestValues>({
    resolver: zodResolver(leaveRequestSchema),
    defaultValues: { type: 'annual', from: tomorrow, to: tomorrow, reason: '' },
  });
  const onSubmit = handleSubmit(async (values) => {
    try {
      const leave = await send(values).unwrap();
      notify.success(t('leave.requested', { count: leave.days }));
      reset({ type: values.type, from: tomorrow, to: tomorrow, reason: '' });
    } catch (e) {
      applyServerErrors(e, setError, ['type', 'from', 'to', 'reason']);
    }
  });
  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label={t('leave.type')} error={fieldError(errors.type?.message)}>
          <NativeSelect {...register('type')}>
            {LEAVE_TYPES.map((ty) => (
              <option key={ty} value={ty}>
                {t(`leave.types.${ty}`)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label={t('common.from')} error={fieldError(errors.from?.message)}>
          <Input type="date" dir="ltr" {...register('from')} />
        </FormField>
        <FormField label={t('common.to')} error={fieldError(errors.to?.message)}>
          <Input type="date" dir="ltr" {...register('to')} />
        </FormField>
      </div>
      <FormField label={t('leave.reason')} error={fieldError(errors.reason?.message)}>
        <Input {...register('reason')} />
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" loading={isLoading}>
          <CalendarPlus aria-hidden /> {t('leave.request')}
        </Button>
      </div>
    </form>
  );
}

export default function LeavePage() {
  const { t } = useTranslation();
  const balance = useGetMyLeaveBalanceQuery();
  const history = useGetMyLeaveQuery();
  const [cancel, { isLoading: cancelling }] = useCancelLeaveMutation();
  const [toCancel, setToCancel] = useState<LeaveRequestDto | null>(null);

  const columns = useMemo<DataTableColumn<LeaveRequestDto>[]>(
    () => [
      {
        id: 'type',
        header: t('leave.type'),
        accessor: (l) => t(`leave.types.${l.type}`),
        mobile: 'title',
      },
      {
        id: 'dates',
        header: t('leave.dates'),
        accessor: (l) => l.from,
        sortable: true,
        mobile: 'subtitle',
        cell: (l) =>
          `${formatDate(l.from)}${l.to !== l.from ? ` – ${formatDate(l.to)}` : ''} (${t('leave.days', { count: l.days })})`,
      },
      { id: 'reason', header: t('leave.reason'), accessor: (l) => l.reason },
      {
        id: 'status',
        header: t('company.users.status'),
        accessor: (l) => l.status,
        cell: (l) => (
          <span className="grid gap-0.5">
            <StatusBadge status={l.status} />
            {l.decisionNote && (
              <span className="text-xs text-muted-foreground">{l.decisionNote}</span>
            )}
          </span>
        ),
      },
      {
        id: 'actions',
        header: t('common.actions'),
        accessor: () => '',
        align: 'end',
        cell: (l) =>
          l.status === 'pending' ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setToCancel(l);
              }}
            >
              {t('common.cancel')}
            </Button>
          ) : null,
      },
    ],
    [t],
  );

  return (
    <div className="grid gap-6">
      <PageHeader title={t('nav.leave')} description={t('leave.subtitle')} />
      {balance.isError ? (
        <QueryError error={balance.error} onRetry={() => void balance.refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {balance.data
            ? balance.data.map((b) => (
                <Card key={b.type} className="gap-2 px-5" data-testid={`balance-${b.type}`}>
                  <span className="text-sm text-muted-foreground">
                    {t(`leave.types.${b.type}`)}
                  </span>
                  <span className="text-2xl font-semibold tabular-nums">
                    {b.remaining ?? '∞'}
                    {b.allowance !== null && (
                      <span className="text-sm font-normal text-muted-foreground">
                        {' '}
                        / {b.allowance}
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t('leave.usedPending', { used: b.used, pending: b.pending })}
                  </span>
                </Card>
              ))
            : [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle>{t('leave.new')}</CardTitle>
          <CardDescription>{t('leave.newHint')}</CardDescription>
        </CardHeader>
        <CardContent>
          <RequestForm />
        </CardContent>
      </Card>
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">{t('leave.history')}</h2>
        {history.isError ? (
          <QueryError error={history.error} onRetry={() => void history.refetch()} />
        ) : (
          <DataTable
            data={history.data ?? []}
            columns={columns}
            getRowId={(l) => l.id}
            loading={history.isLoading}
            caption={t('leave.history')}
            emptyTitle={t('leave.emptyMine')}
          />
        )}
      </section>
      <ConfirmDialog
        open={toCancel !== null}
        onOpenChange={(o) => {
          if (!o) setToCancel(null);
        }}
        title={t('leave.cancelTitle')}
        confirmLabel={t('leave.cancelConfirm')}
        cancelLabel={t('common.back')}
        destructive
        loading={cancelling}
        onConfirm={async () => {
          if (!toCancel) return;
          try {
            await cancel(toCancel.id).unwrap();
            notify.success(t('leave.cancelled'));
          } catch (e) {
            notify.apiError(e);
          }
        }}
      />
    </div>
  );
}
