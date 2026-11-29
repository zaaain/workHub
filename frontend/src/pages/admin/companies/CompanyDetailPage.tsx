import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Ban, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { ModulePicker } from '@/components/common/ModulePicker';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { notify } from '@/components/common/Toast';
import { useCatalogPricing } from '@/hooks/useCatalogPricing';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import { useGetCompanyQuery, useUpdateCompanyMutation } from '@/redux/containers/admin/adminApi';
import { companyModulesSchema, type CompanyModulesValues } from '@/schemas/company';
import { SELLABLE_MODULE_KEYS, type AdminCompanyDetailDto } from '@/types/contracts';
import { formatDate, formatMoney } from '@/utils/format';

import { InvoicesTable } from '../billing/InvoicesTable';

function ModulesForm({ company }: { company: AdminCompanyDetailDto }) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [updateCompany, { isLoading }] = useUpdateCompanyMutation();
  const current = SELLABLE_MODULE_KEYS.filter((m) => company.enabledModules.includes(m));
  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<CompanyModulesValues>({
    resolver: zodResolver(companyModulesSchema),
    defaultValues: { plan: company.plan, enabledModules: current },
  });

  const selected = useWatch({ control, name: 'enabledModules' });
  const plan = useWatch({ control, name: 'plan' });
  const pricing = useCatalogPricing();

  const onSubmit = handleSubmit(async ({ plan: nextPlan, enabledModules }) => {
    try {
      const updated = await updateCompany({
        id: company.id,
        body: { plan: nextPlan, enabledModules },
      }).unwrap();
      reset({
        plan: updated.plan,
        enabledModules: SELLABLE_MODULE_KEYS.filter((m) => updated.enabledModules.includes(m)),
      });
      notify.success(t('admin.company.modulesSaved'));
    } catch (e) {
      applyServerErrors(e, setError, ['enabledModules']);
    }
  });

  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <Can
        permission="modules:manage"
        fallback={
          <ModulePicker
            registration={register('enabledModules')}
            selected={selected}
            prices={pricing.prices}
            suite={company.plan === 'suite' ? pricing.suite : null}
            disabled
          />
        }
      >
        <FormField label={t('catalog.plan')} className="max-w-sm">
          <NativeSelect {...register('plan')}>
            <option value="modular">{t('catalog.plans.modular')}</option>
            <option value="suite">{pricing.suite?.name ?? t('catalog.plans.suite')}</option>
          </NativeSelect>
        </FormField>
        <ModulePicker
          registration={register('enabledModules')}
          selected={selected}
          prices={pricing.prices}
          suite={plan === 'suite' ? pricing.suite : null}
          error={fieldError(errors.enabledModules?.message)}
        />
        <div className="flex justify-end">
          <Button type="submit" loading={isLoading} disabled={!isDirty}>
            {t('admin.company.saveModules')}
          </Button>
        </div>
      </Can>
    </form>
  );
}

export default function CompanyDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { data: company, isLoading, isError, error, refetch } = useGetCompanyQuery(id);
  const [updateCompany, { isLoading: updating }] = useUpdateCompanyMutation();
  const [confirm, setConfirm] = useState<'suspend' | 'activate' | null>(null);

  const back = (
    <Link
      to="/admin/companies"
      className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> {t('admin.company.back')}
    </Link>
  );

  if (isError) {
    return (
      <div className="grid gap-6">
        {back}
        <QueryError error={error} onRetry={() => void refetch()} />
      </div>
    );
  }
  if (isLoading || !company) {
    return (
      <div className="grid gap-6">
        {back}
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const suspended = company.status === 'suspended';
  const facts: [string, React.ReactNode][] = [
    [
      t('admin.company.slug'),
      <span key="slug" dir="ltr">
        {company.slug}
      </span>,
    ],
    [
      t('admin.company.admin'),
      company.admin ? (
        <span key="admin" className="grid">
          <span>{company.admin.name}</span>
          <span className="text-xs text-muted-foreground" dir="ltr">
            {company.admin.email}
          </span>
        </span>
      ) : (
        '—'
      ),
    ],
    [t('admin.companies.users'), company.users],
    [t('catalog.plan'), t(`catalog.plans.${company.plan}`)],
    [t('admin.companies.fee'), formatMoney(company.monthlyFee)],
    [t('admin.companies.billing'), <StatusBadge key="billing" status={company.billingStatus} />],
    [t('admin.companies.created'), formatDate(company.createdAt)],
  ];

  return (
    <div className="grid gap-6">
      {back}
      <PageHeader
        title={company.name}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={company.status} />
            <Can permission="companies:write">
              {suspended ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setConfirm('activate');
                  }}
                >
                  <CheckCircle2 aria-hidden /> {t('admin.company.activate')}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  className="text-destructive"
                  onClick={() => {
                    setConfirm('suspend');
                  }}
                >
                  <Ban aria-hidden /> {t('admin.company.suspend')}
                </Button>
              )}
            </Can>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader className="flex flex-row items-center gap-3">
            <img src={company.branding.logoUrl} alt="" className="size-10 rounded-lg" />
            <div className="grid gap-0.5">
              <CardTitle>{t('admin.company.overview')}</CardTitle>
              <CardDescription className="flex items-center gap-1.5">
                <span
                  className="inline-block size-3 rounded-full border"
                  style={{ backgroundColor: company.branding.primaryColor }}
                  aria-hidden
                />
                <span dir="ltr">{company.branding.primaryColor}</span>
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm">
              {facts.map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-end font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t('admin.modules.title')}</CardTitle>
            <CardDescription>{t('admin.company.modulesHint')}</CardDescription>
          </CardHeader>
          <CardContent>
            <ModulesForm key={company.enabledModules.join()} company={company} />
          </CardContent>
        </Card>
      </div>

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">{t('admin.billing.invoices')}</h2>
        <InvoicesTable invoices={company.invoices} showCompany={false} />
      </section>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        title={t(
          confirm === 'suspend' ? 'admin.company.suspendTitle' : 'admin.company.activateTitle',
          { name: company.name },
        )}
        description={t(
          confirm === 'suspend' ? 'admin.company.suspendBody' : 'admin.company.activateBody',
        )}
        confirmLabel={t(confirm === 'suspend' ? 'admin.company.suspend' : 'admin.company.activate')}
        cancelLabel={t('common.cancel')}
        destructive={confirm === 'suspend'}
        loading={updating}
        onConfirm={async () => {
          try {
            await updateCompany({
              id: company.id,
              body: { status: confirm === 'suspend' ? 'suspended' : 'active' },
            }).unwrap();
            notify.success(
              t(confirm === 'suspend' ? 'admin.company.suspended' : 'admin.company.activated'),
            );
            setConfirm(null);
          } catch (e) {
            notify.apiError(e);
          }
        }}
      />
    </div>
  );
}
