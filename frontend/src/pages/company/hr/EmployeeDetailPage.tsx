import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, BarChart3, FileText, IdCard } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { Card, CardContent } from '@/components/common/Card';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/common/Tabs';
import { notify } from '@/components/common/Toast';
import { useHasPermission } from '@/hooks/useAuth';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import { DocumentsPanel } from '@/pages/common/hr/DocumentsPanel';
import { ReportPanel } from '@/pages/common/hr/ReportPanel';
import { useGetEmployeeQuery, useUpdateEmployeeMutation } from '@/redux/containers/hr/hrApi';
import { employeeSchema, type EmployeeValues } from '@/schemas/hr';
import { DEPARTMENTS, type EmployeeDto } from '@/types/contracts';
import { formatMoney } from '@/utils/format';

function EmployeeForm({ employee }: { employee: EmployeeDto }) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const canEdit = useHasPermission('hr:write');
  const [update, { isLoading }] = useUpdateEmployeeMutation();
  const {
    userId: _u,
    name: _n,
    email: _e,
    phone: _p,
    role: _r,
    status: _s,
    employeeCode: _c,
    ...initial
  } = employee;
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<EmployeeValues>({ resolver: zodResolver(employeeSchema), defaultValues: initial });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await update({ id: employee.userId, body: values }).unwrap();
      reset(values);
      notify.success(t('common.saved'));
    } catch (e) {
      applyServerErrors(e, setError, [
        'designation',
        'department',
        'joiningDate',
        'cnic',
        'basicSalary',
        'taxPercent',
      ]);
    }
  });
  const num = {
    type: 'number',
    inputMode: 'decimal',
    min: 0,
    dir: 'ltr',
    disabled: !canEdit,
  } as const;

  return (
    <form className="grid gap-6" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <fieldset className="grid gap-4 sm:grid-cols-2" disabled={!canEdit}>
        <legend className="mb-2 font-semibold">{t('hr.job')}</legend>
        <FormField label={t('hr.designation')} error={fieldError(errors.designation?.message)}>
          <Input {...register('designation')} />
        </FormField>
        <FormField label={t('hr.department')} error={fieldError(errors.department?.message)}>
          <NativeSelect {...register('department')}>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {t(`hr.departments.${d}`)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label={t('hr.joiningDate')} error={fieldError(errors.joiningDate?.message)}>
          <Input type="date" dir="ltr" {...register('joiningDate')} />
        </FormField>
        <FormField
          label={t('hr.cnic')}
          hint="12345-1234567-1"
          error={fieldError(errors.cnic?.message)}
        >
          <Input dir="ltr" inputMode="numeric" {...register('cnic')} />
        </FormField>
        <FormField label={t('hr.address')} error={fieldError(errors.address?.message)}>
          <Input {...register('address')} />
        </FormField>
        <FormField
          label={t('hr.emergencyContact')}
          error={fieldError(errors.emergencyContact?.message)}
        >
          <Input {...register('emergencyContact')} />
        </FormField>
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-3" disabled={!canEdit}>
        <legend className="mb-2 font-semibold">{t('hr.salary')}</legend>
        <FormField label={t('hr.basicSalary')} error={fieldError(errors.basicSalary?.message)}>
          <Input {...num} {...register('basicSalary', { valueAsNumber: true })} />
        </FormField>
        <FormField label={t('hr.house')} error={fieldError(errors.allowances?.house?.message)}>
          <Input {...num} {...register('allowances.house', { valueAsNumber: true })} />
        </FormField>
        <FormField
          label={t('hr.transport')}
          error={fieldError(errors.allowances?.transport?.message)}
        >
          <Input {...num} {...register('allowances.transport', { valueAsNumber: true })} />
        </FormField>
        <FormField label={t('hr.medical')} error={fieldError(errors.allowances?.medical?.message)}>
          <Input {...num} {...register('allowances.medical', { valueAsNumber: true })} />
        </FormField>
        <FormField label={t('hr.taxPercent')} error={fieldError(errors.taxPercent?.message)}>
          <Input {...num} step={0.5} {...register('taxPercent', { valueAsNumber: true })} />
        </FormField>
        <FormField label={t('hr.bankAccount')} error={fieldError(errors.bankAccount?.message)}>
          <Input dir="ltr" {...register('bankAccount')} />
        </FormField>
      </fieldset>
      <Can permission="hr:write">
        <div className="flex justify-end">
          <Button type="submit" loading={isLoading} disabled={!isDirty}>
            {t('common.save')}
          </Button>
        </div>
      </Can>
    </form>
  );
}

export default function EmployeeDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { data, isLoading, isError, error, refetch } = useGetEmployeeQuery(id);
  const canDocs = useHasPermission('documents:read');

  const back = (
    <Link
      to="/app/hr"
      className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> {t('hr.back')}
    </Link>
  );
  if (isError)
    return (
      <div className="grid gap-6">
        {back}
        <QueryError error={error} onRetry={() => void refetch()} />
      </div>
    );
  if (isLoading || !data)
    return (
      <div className="grid gap-6">
        {back}
        <Skeleton className="h-96" />
      </div>
    );

  const gross =
    data.basicSalary + data.allowances.house + data.allowances.transport + data.allowances.medical;
  return (
    <div className="grid gap-6">
      {back}
      <PageHeader
        title={data.name}
        description={`${data.designation} · ${t(`hr.departments.${data.department}`)} · ${data.employeeCode}`}
        actions={<StatusBadge status={data.status} />}
      />
      <Card>
        <CardContent className="flex flex-wrap items-center gap-4">
          <Avatar name={data.name} className="size-12" />
          <div className="grid text-sm">
            <span dir="ltr">{data.email}</span>
            <span className="text-muted-foreground" dir="ltr">
              {data.phone ?? '—'}
            </span>
          </div>
          <div className="ms-auto text-end text-sm">
            <span className="text-muted-foreground">{t('hr.monthlyGross')}</span>
            <div className="text-lg font-semibold tabular-nums" dir="ltr">
              {formatMoney(gross)}
            </div>
          </div>
        </CardContent>
      </Card>
      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">
            <IdCard aria-hidden /> {t('hr.record')}
          </TabsTrigger>
          {canDocs && (
            <TabsTrigger value="documents">
              <FileText aria-hidden /> {t('documents.title')}
            </TabsTrigger>
          )}
          <TabsTrigger value="report">
            <BarChart3 aria-hidden /> {t('report.title')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="profile">
          <Card>
            <CardContent>
              <EmployeeForm key={data.userId} employee={data} />
            </CardContent>
          </Card>
        </TabsContent>
        {canDocs && (
          <TabsContent value="documents">
            <DocumentsPanel userId={data.userId} />
          </TabsContent>
        )}
        <TabsContent value="report">
          <ReportPanel userId={data.userId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
