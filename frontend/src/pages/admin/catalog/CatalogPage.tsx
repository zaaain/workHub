import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { Checkbox } from '@/components/common/Checkbox';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { notify } from '@/components/common/Toast';
import { useHasPermission } from '@/hooks/useAuth';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useCreateCatalogModuleMutation,
  useGetCatalogQuery,
  useUpdateCatalogModuleMutation,
  useUpdateSuiteMutation,
} from '@/redux/containers/catalog/catalogApi';
import {
  catalogModuleSchema,
  editCatalogModuleSchema,
  suiteSchema,
  type CatalogModuleValues,
  type EditCatalogModuleValues,
  type SuiteValues,
} from '@/schemas/catalog';
import { CATALOG_STATUSES, type CatalogModuleDto, type SuitePlanDto } from '@/types/contracts';
import { formatMoney } from '@/utils/format';

function SuiteCard({ suite }: { suite: SuitePlanDto }) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const canEdit = useHasPermission('modules:manage');
  const [updateSuite, { isLoading }] = useUpdateSuiteMutation();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<SuiteValues>({
    resolver: zodResolver(suiteSchema),
    defaultValues: { name: suite.name, price: suite.price },
  });
  const saving = suite.listPrice - suite.price;

  const onSubmit = handleSubmit(async (values) => {
    try {
      const next = await updateSuite(values).unwrap();
      reset({ name: next.name, price: next.price });
      notify.success(t('common.saved'));
    } catch (e) {
      applyServerErrors(e, setError, ['name', 'price']);
    }
  });

  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" aria-hidden /> {t('catalog.suiteTitle')}
        </CardTitle>
        <CardDescription>
          {t('catalog.suiteHint', {
            count: suite.modules.length,
            list: formatMoney(suite.listPrice),
          })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end"
          onSubmit={(e) => void onSubmit(e)}
          noValidate
        >
          <FormAlert message={errors.root?.message} />
          <FormField label={t('catalog.suiteName')} error={fieldError(errors.name?.message)}>
            <Input disabled={!canEdit} {...register('name')} />
          </FormField>
          <FormField label={t('catalog.price')} error={fieldError(errors.price?.message)}>
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              step={500}
              dir="ltr"
              disabled={!canEdit}
              {...register('price', { valueAsNumber: true })}
            />
          </FormField>
          <Can permission="modules:manage">
            <Button type="submit" loading={isLoading} disabled={!isDirty}>
              {t('common.save')}
            </Button>
          </Can>
        </form>
        <p className="mt-3 text-sm text-muted-foreground" data-testid="suite-saving">
          {saving > 0
            ? t('catalog.suiteSaving', { amount: formatMoney(saving) })
            : t('catalog.suiteNoSaving')}
        </p>
      </CardContent>
    </Card>
  );
}

function DependencyChecks({
  options,
  registration,
}: {
  options: CatalogModuleDto[];
  /** `register('dependencies')`: the checkboxes stay uncontrolled. */
  registration: UseFormRegisterReturn;
}) {
  const { t } = useTranslation();
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium">{t('catalog.dependencies')}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((m) => (
          <label key={m.key} className="flex items-center gap-2 text-sm">
            <Checkbox value={m.key} {...registration} />
            {m.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function CreateModuleForm({
  modules,
  onDone,
}: {
  modules: CatalogModuleDto[];
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [create, { isLoading }] = useCreateCatalogModuleMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CatalogModuleValues>({
    resolver: zodResolver(catalogModuleSchema),
    defaultValues: { key: '', name: '', description: '', price: 5000, dependencies: [] },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const created = await create(values).unwrap();
      notify.success(t('catalog.created', { name: created.name }));
      onDone();
    } catch (e) {
      applyServerErrors(e, setError, ['key', 'name', 'description', 'price', 'dependencies']);
    }
  });

  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label={t('catalog.key')}
          hint={t('catalog.keyHint')}
          error={fieldError(errors.key?.message)}
        >
          <Input dir="ltr" autoCapitalize="none" spellCheck={false} {...register('key')} />
        </FormField>
        <FormField label={t('catalog.name')} error={fieldError(errors.name?.message)}>
          <Input {...register('name')} />
        </FormField>
      </div>
      <FormField label={t('catalog.description')} error={fieldError(errors.description?.message)}>
        <Input {...register('description')} />
      </FormField>
      <FormField
        label={t('catalog.price')}
        error={fieldError(errors.price?.message)}
        className="max-w-xs"
      >
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          step={500}
          dir="ltr"
          {...register('price', { valueAsNumber: true })}
        />
      </FormField>
      <DependencyChecks options={modules} registration={register('dependencies')} />
      <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
        {t('catalog.newHint')}
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={isLoading}>
          {t('catalog.add')}
        </Button>
      </div>
    </form>
  );
}

function EditModuleForm({
  entry,
  modules,
  onDone,
}: {
  entry: CatalogModuleDto;
  modules: CatalogModuleDto[];
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [update, { isLoading }] = useUpdateCatalogModuleMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EditCatalogModuleValues>({
    resolver: zodResolver(editCatalogModuleSchema),
    defaultValues: {
      name: entry.name,
      description: entry.description,
      price: entry.price,
      status: entry.status,
      dependencies: entry.dependencies,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await update({ key: entry.key, body: values }).unwrap();
      notify.success(t('common.saved'));
      onDone();
    } catch (e) {
      applyServerErrors(e, setError, ['name', 'description', 'price', 'status', 'dependencies']);
    }
  });

  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <FormField label={t('catalog.name')} error={fieldError(errors.name?.message)}>
        <Input {...register('name')} />
      </FormField>
      <FormField label={t('catalog.description')} error={fieldError(errors.description?.message)}>
        <Input {...register('description')} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('catalog.price')} error={fieldError(errors.price?.message)}>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            step={500}
            dir="ltr"
            {...register('price', { valueAsNumber: true })}
          />
        </FormField>
        <FormField label={t('catalog.status')} error={fieldError(errors.status?.message)}>
          <NativeSelect {...register('status')}>
            {CATALOG_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>
      {entry.shipped ? (
        <p className="text-sm text-muted-foreground">
          {entry.dependencies.length
            ? t('catalog.fixedDeps', { modules: entry.dependencies.join(', ') })
            : t('catalog.noDeps')}
        </p>
      ) : (
        <DependencyChecks
          options={modules.filter((m) => m.key !== entry.key)}
          registration={register('dependencies')}
        />
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={isLoading}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  );
}

export default function CatalogPage() {
  const { t } = useTranslation();
  const canEdit = useHasPermission('modules:manage');
  const { data, isLoading, isError, error, refetch } = useGetCatalogQuery();
  const [target, setTarget] = useState<CatalogModuleDto | 'new' | null>(null);
  const modules = useMemo(() => data?.modules ?? [], [data]);

  const columns = useMemo<DataTableColumn<CatalogModuleDto>[]>(
    () => [
      {
        id: 'name',
        header: t('catalog.module'),
        accessor: (m) => m.name,
        sortable: true,
        mobile: 'title',
        cell: (m) => (
          <span className="grid">
            <span className="font-medium">{m.name}</span>
            <span className="max-w-md truncate text-xs text-muted-foreground">{m.description}</span>
          </span>
        ),
      },
      {
        id: 'key',
        header: t('catalog.key'),
        accessor: (m) => m.key,
        mobile: 'subtitle',
        cell: (m) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs" dir="ltr">
            {m.key}
          </code>
        ),
      },
      {
        id: 'price',
        header: t('catalog.price'),
        accessor: (m) => m.price,
        sortable: true,
        align: 'end',
        cell: (m) => <span dir="ltr">{formatMoney(m.price)}</span>,
      },
      {
        id: 'status',
        header: t('catalog.status'),
        accessor: (m) => m.status,
        cell: (m) => (
          <span className="flex flex-wrap gap-1">
            <StatusBadge status={m.status} />
            {!m.shipped && <Badge variant="outline">{t('catalog.comingSoon')}</Badge>}
          </span>
        ),
      },
      {
        id: 'companies',
        header: t('catalog.companies'),
        accessor: (m) => m.companies,
        sortable: true,
        align: 'end',
      },
    ],
    [t],
  );

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('nav.catalog')}
        description={t('catalog.subtitle')}
        actions={
          <Can permission="modules:manage">
            <Button
              onClick={() => {
                setTarget('new');
              }}
            >
              <Plus aria-hidden /> {t('catalog.add')}
            </Button>
          </Can>
        }
      />
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          {data ? (
            <SuiteCard key={`${data.suite.name}${data.suite.price}`} suite={data.suite} />
          ) : (
            <Skeleton className="h-40" />
          )}
          <DataTable
            data={modules}
            columns={columns}
            getRowId={(m) => m.key}
            loading={isLoading}
            caption={t('nav.catalog')}
            emptyTitle={t('catalog.empty')}
            {...(canEdit ? { onRowClick: setTarget } : {})}
          />
          {canEdit && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Pencil className="size-3" aria-hidden /> {t('catalog.editHint')}
            </p>
          )}
        </>
      )}
      <Modal
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title={target === 'new' ? t('catalog.addTitle') : target ? target.name : ''}
        description={target === 'new' ? t('catalog.addDesc') : undefined}
        closeLabel={t('common.close')}
        size="lg"
      >
        {target === 'new' ? (
          <CreateModuleForm
            modules={modules}
            onDone={() => {
              setTarget(null);
            }}
          />
        ) : (
          target && (
            <EditModuleForm
              key={target.key}
              entry={target}
              modules={modules}
              onDone={() => {
                setTarget(null);
              }}
            />
          )
        )}
      </Modal>
    </div>
  );
}
