import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CheckCircle2, Clock, Send, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { Checkbox } from '@/components/common/Checkbox';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { ModuleRequestCard } from '@/components/common/ModuleRequestCard';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { notify } from '@/components/common/Toast';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useCancelModuleRequestMutation,
  useGetCompanyModulesQuery,
  useRequestModulesMutation,
} from '@/redux/containers/catalog/catalogApi';
import { moduleRequestSchema, type ModuleRequestValues } from '@/schemas/catalog';
import {
  isModuleKey,
  missingModuleDependencies,
  monthlyFee,
  type CompanyModulesDto,
  type ModuleKey,
} from '@/types/contracts';
import { cn } from '@/utils/cn';
import { formatMoney } from '@/utils/format';

function RequestForm({ data }: { data: CompanyModulesDto }) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [send, { isLoading }] = useRequestModulesMutation();
  const pending = data.requests.find((r) => r.status === 'pending');
  const current = data.enabledModules.filter((m) => m !== 'core');
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<ModuleRequestValues>({
    resolver: zodResolver(moduleRequestSchema),
    defaultValues: { plan: data.plan, modules: current, note: '' },
  });
  const plan = useWatch({ control, name: 'plan' });
  const selected = useWatch({ control, name: 'modules' });
  const prices = useMemo(
    () => Object.fromEntries(data.catalog.map((m) => [m.key, m.price])),
    [data.catalog],
  );
  const chosen = ['core', ...selected.filter(isModuleKey)] as ModuleKey[];
  const fee = plan === 'suite' ? data.suite.price : monthlyFee(chosen, prices);
  const saving = data.suite.listPrice - data.suite.price;
  const locked = Boolean(pending);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await send({
        plan: values.plan,
        modules: values.modules.filter(isModuleKey),
        ...(values.note ? { note: values.note } : {}),
      }).unwrap();
      notify.success(t('catalog.requestSent'));
    } catch (e) {
      applyServerErrors(e, setError, ['modules', 'note']);
    }
  });

  return (
    <form className="grid gap-6" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <fieldset className="grid gap-3 sm:grid-cols-2" disabled={locked}>
        <legend className="mb-2 text-sm font-medium">{t('catalog.choosePlan')}</legend>
        {(['modular', 'suite'] as const).map((p) => (
          <label
            key={p}
            className={cn(
              'flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors hover:bg-muted/40',
              plan === p && 'border-primary ring-1 ring-primary',
            )}
            data-testid={`plan-${p}`}
          >
            <input type="radio" value={p} className="mt-1 accent-primary" {...register('plan')} />
            <span className="grid gap-1">
              <span className="flex items-center gap-2 font-semibold">
                {p === 'suite' && <Sparkles className="size-4 text-primary" aria-hidden />}
                {p === 'suite' ? data.suite.name : t('catalog.plans.modular')}
              </span>
              <span className="text-sm text-muted-foreground">
                {p === 'suite'
                  ? t('catalog.suiteOffer', {
                      price: formatMoney(data.suite.price),
                      count: data.suite.modules.length,
                    })
                  : t('catalog.modularOffer')}
              </span>
              {p === 'suite' && saving > 0 && (
                <Badge variant="success">
                  {t('catalog.save', { amount: formatMoney(saving) })}
                </Badge>
              )}
            </span>
          </label>
        ))}
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {data.catalog.map((m) => {
          const shipped = m.shipped;
          const included = plan === 'suite' && shipped;
          const checked = included || selected.includes(m.key);
          const missing =
            shipped && checked && plan === 'modular'
              ? missingModuleDependencies(m.key as ModuleKey, chosen)
              : [];
          const isCurrent = (data.enabledModules as string[]).includes(m.key);
          return (
            <label
              key={m.key}
              data-testid={`market-${m.key}`}
              className={cn(
                'flex gap-3 rounded-xl border p-4 transition-colors',
                shipped && !locked && plan === 'modular'
                  ? 'cursor-pointer hover:bg-muted/40'
                  : 'opacity-90',
                checked && 'border-primary/50 bg-primary/5',
                missing.length > 0 && 'border-warning',
              )}
            >
              <Checkbox
                value={m.key}
                className="mt-0.5"
                disabled={!shipped || locked || plan === 'suite'}
                {...register('modules')}
              />
              <span className="grid min-w-0 flex-1 gap-1">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{m.name}</span>
                  <span className="text-sm tabular-nums" dir="ltr">
                    {formatMoney(m.price)}
                    <span className="text-xs text-muted-foreground">{t('catalog.perMonth')}</span>
                  </span>
                </span>
                <span className="text-sm text-muted-foreground">{m.description}</span>
                <span className="flex flex-wrap gap-1">
                  {isCurrent && <Badge variant="success">{t('catalog.active')}</Badge>}
                  {!shipped && <Badge variant="outline">{t('catalog.comingSoon')}</Badge>}
                  {included && <Badge variant="secondary">{t('catalog.inSuite')}</Badge>}
                </span>
                {missing.length > 0 && (
                  <span className="flex items-center gap-1 text-xs text-warning-foreground dark:text-warning">
                    <AlertTriangle className="size-3" aria-hidden />
                    {t('admin.modules.needs', {
                      modules: missing.map((x) => t(`nav.${x}`)).join(', '),
                    })}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
      {errors.modules?.message && (
        <p role="alert" className="text-sm text-destructive">
          {fieldError(errors.modules.message)}
        </p>
      )}

      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <FormField
            label={t('catalog.noteToWorkhub')}
            hint={t('common.optional')}
            error={fieldError(errors.note?.message)}
          >
            <Input disabled={locked} {...register('note')} />
          </FormField>
          <div className="grid gap-2 sm:justify-items-end">
            <span className="text-sm text-muted-foreground">
              {t('catalog.newFee')}{' '}
              <strong
                className="text-lg text-foreground tabular-nums"
                dir="ltr"
                data-testid="request-fee"
              >
                {formatMoney(fee)}
              </strong>
              <span className="text-xs">{t('catalog.perMonth')}</span>
            </span>
            <Button type="submit" loading={isLoading} disabled={locked}>
              <Send aria-hidden /> {t('catalog.sendRequest')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

export default function ModulesPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useGetCompanyModulesQuery();
  const [cancel, { isLoading: cancelling }] = useCancelModuleRequestMutation();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const pending = data?.requests.find((r) => r.status === 'pending');

  if (isError) return <QueryError error={error} onRetry={() => void refetch()} />;

  return (
    <div className="grid gap-6">
      <PageHeader title={t('nav.modules')} description={t('catalog.companySubtitle')} />
      {isLoading || !data ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-success" aria-hidden /> {t('catalog.current')}
              </CardTitle>
              <CardDescription>
                {data.plan === 'suite' ? data.suite.name : t('catalog.plans.modular')} ·{' '}
                <span dir="ltr" data-testid="current-fee">
                  {formatMoney(data.monthlyFee)}
                </span>
                {t('catalog.perMonth')}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              {data.enabledModules
                .filter((m) => m !== 'core')
                .map((m) => (
                  <Badge key={m} variant="secondary">
                    {t(`nav.${m}`)}
                  </Badge>
                ))}
            </CardContent>
          </Card>

          {pending && (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-xl border border-warning bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="flex items-center gap-2 text-sm">
                <Clock className="size-4" aria-hidden /> {t('catalog.pendingBanner')}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setConfirmCancel(true);
                }}
              >
                {t('catalog.cancelRequest')}
              </Button>
            </div>
          )}

          <RequestForm
            key={`${data.plan}${data.enabledModules.join()}${pending?.id ?? ''}`}
            data={data}
          />

          {data.requests.length > 0 && (
            <section className="grid gap-3">
              <h2 className="text-lg font-semibold">{t('catalog.history')}</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {data.requests.map((r) => (
                  <ModuleRequestCard key={r.id} request={r} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t('catalog.cancelRequest')}
        description={t('catalog.cancelBody')}
        confirmLabel={t('catalog.cancelRequest')}
        cancelLabel={t('common.back')}
        destructive
        loading={cancelling}
        onConfirm={async () => {
          if (!pending) return;
          try {
            await cancel(pending.id).unwrap();
            notify.success(t('catalog.requestCancelled'));
          } catch (e) {
            notify.apiError(e);
          }
        }}
      />
    </div>
  );
}
