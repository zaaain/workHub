import { zodResolver } from '@hookform/resolvers/zod';
import { Play, Wallet } from 'lucide-react';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { StatusBadge } from '@/components/common/StatusBadge';
import { notify } from '@/components/common/Toast';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useCreatePayrollRunMutation,
  useGetPayrollRunsQuery,
} from '@/redux/containers/payroll/payrollApi';
import { payrollRunSchema, type PayrollRunValues } from '@/schemas/payroll';
import type { PayrollRunDto } from '@/types/contracts';
import { addMonths, monthOf } from '@/utils/date';
import { formatMoney, formatPeriod } from '@/utils/format';

function RunForm() {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const navigate = useNavigate();
  const [create, { isLoading }] = useCreatePayrollRunMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PayrollRunValues>({
    resolver: zodResolver(payrollRunSchema),
    defaultValues: { period: monthOf() },
  });
  const onSubmit = handleSubmit(async ({ period }) => {
    try {
      const run = await create(period).unwrap();
      notify.success(
        t('payroll.created', { period: formatPeriod(run.period), count: run.employees }),
      );
      void navigate(`/app/payroll/${run.id}`);
    } catch (e) {
      applyServerErrors(e, setError, ['period']);
    }
  });
  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(e) => void onSubmit(e)}
      noValidate
    >
      <FormAlert message={errors.root?.message} />
      <FormField
        label={t('payroll.month')}
        error={fieldError(errors.period?.message)}
        className="sm:w-56"
      >
        <Input
          type="month"
          dir="ltr"
          max={monthOf()}
          min={addMonths(monthOf(), -24)}
          {...register('period')}
        />
      </FormField>
      <Button type="submit" loading={isLoading}>
        <Play aria-hidden /> {t('payroll.run')}
      </Button>
    </form>
  );
}

export default function PayrollPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useGetPayrollRunsQuery();
  const columns = useMemo<DataTableColumn<PayrollRunDto>[]>(
    () => [
      {
        id: 'period',
        header: t('payroll.month'),
        accessor: (r) => r.period,
        sortable: true,
        mobile: 'title',
        cell: (r) => formatPeriod(r.period),
      },
      {
        id: 'status',
        header: t('company.users.status'),
        accessor: (r) => r.status,
        cell: (r) => <StatusBadge status={r.status} />,
      },
      {
        id: 'employees',
        header: t('payroll.employees'),
        accessor: (r) => r.employees,
        align: 'end',
      },
      {
        id: 'gross',
        header: t('payroll.gross'),
        accessor: (r) => r.gross,
        align: 'end',
        cell: (r) => <span dir="ltr">{formatMoney(r.gross)}</span>,
      },
      {
        id: 'deductions',
        header: t('payroll.deductions'),
        accessor: (r) => r.deductions,
        align: 'end',
        cell: (r) => <span dir="ltr">{formatMoney(r.deductions)}</span>,
      },
      {
        id: 'net',
        header: t('payroll.net'),
        accessor: (r) => r.net,
        align: 'end',
        mobile: 'subtitle',
        cell: (r) => <strong dir="ltr">{formatMoney(r.net)}</strong>,
      },
    ],
    [t],
  );
  return (
    <div className="grid gap-6">
      <PageHeader title={t('nav.payroll')} description={t('payroll.subtitle')} />
      <Can permission="payroll:run">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="size-4" aria-hidden /> {t('payroll.newRun')}
            </CardTitle>
            <CardDescription>{t('payroll.newRunHint')}</CardDescription>
          </CardHeader>
          <CardContent>
            <RunForm />
          </CardContent>
        </Card>
      </Can>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          data={data ?? []}
          columns={columns}
          getRowId={(r) => r.id}
          loading={isLoading}
          caption={t('payroll.runs')}
          emptyTitle={t('payroll.empty')}
          onRowClick={(r) => {
            void navigate(`/app/payroll/${r.id}`);
          }}
        />
      )}
    </div>
  );
}
