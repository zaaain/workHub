import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { Button } from '@/components/common/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { ModulePicker } from '@/components/common/ModulePicker';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { notify } from '@/components/common/Toast';
import { useCatalogPricing } from '@/hooks/useCatalogPricing';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import { useRegisterCompanyMutation } from '@/redux/containers/admin/adminApi';
import { registerCompanySchema, slugify, type RegisterCompanyValues } from '@/schemas/company';

const DEFAULTS: RegisterCompanyValues = {
  name: '',
  slug: '',
  primaryColor: '#0284c7',
  status: 'trial',
  plan: 'modular',
  enabledModules: ['team', 'attendance'],
  admin: { name: '', email: '', password: '' },
};

export default function RegisterCompanyPage() {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const navigate = useNavigate();
  const [registerCompany, { isLoading }] = useRegisterCompanyMutation();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    getValues,
    formState: { errors },
  } = useForm<RegisterCompanyValues>({
    resolver: zodResolver(registerCompanySchema),
    defaultValues: DEFAULTS,
  });

  const selected = useWatch({ control, name: 'enabledModules' });
  const plan = useWatch({ control, name: 'plan' });
  const pricing = useCatalogPricing();

  const onSubmit = handleSubmit(async (values) => {
    try {
      const company = await registerCompany(values).unwrap();
      notify.success(t('admin.register.success', { name: company.name }));
      void navigate(`/admin/companies/${company.id}`, { replace: true });
    } catch (e) {
      applyServerErrors(e, setError, [
        'name',
        'slug',
        'primaryColor',
        'enabledModules',
        'admin.email',
        'admin.password',
      ]);
    }
  });

  const nameField = register('name', {
    // Suggest a slug from the name until the admin edits the slug themselves.
    onBlur: () => {
      if (!getValues('slug'))
        setValue('slug', slugify(getValues('name')), { shouldValidate: true });
    },
  });

  return (
    <div className="grid max-w-3xl gap-6">
      <Link
        to="/admin/companies"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> {t('admin.company.back')}
      </Link>
      <PageHeader title={t('admin.register.title')} description={t('admin.register.subtitle')} />

      <form className="grid gap-6" onSubmit={(e) => void onSubmit(e)} noValidate>
        <FormAlert message={errors.root?.message} />

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.register.company')}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('admin.register.name')} error={fieldError(errors.name?.message)}>
              <Input autoComplete="organization" {...nameField} />
            </FormField>
            <FormField
              label={t('admin.register.slug')}
              hint={t('admin.register.slugHint')}
              error={fieldError(errors.slug?.message)}
            >
              <Input dir="ltr" autoCapitalize="none" spellCheck={false} {...register('slug')} />
            </FormField>
            <FormField
              label={t('admin.register.color')}
              error={fieldError(errors.primaryColor?.message)}
            >
              <Input type="color" className="h-10 p-1" {...register('primaryColor')} />
            </FormField>
            <FormField
              label={t('admin.register.status')}
              error={fieldError(errors.status?.message)}
            >
              <NativeSelect {...register('status')}>
                <option value="trial">{t('admin.register.statusTrial')}</option>
                <option value="active">{t('admin.register.statusActive')}</option>
              </NativeSelect>
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.modules.title')}</CardTitle>
            <CardDescription>{t('admin.modules.hint')}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <FormField label={t('catalog.plan')} className="max-w-sm">
              <NativeSelect {...register('plan')}>
                <option value="modular">{t('catalog.plans.modular')}</option>
                <option value="suite">
                  {pricing.suite ? pricing.suite.name : t('catalog.plans.suite')}
                </option>
              </NativeSelect>
            </FormField>
            <ModulePicker
              registration={register('enabledModules')}
              selected={selected}
              prices={pricing.prices}
              suite={plan === 'suite' ? pricing.suite : null}
              error={fieldError(errors.enabledModules?.message)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.register.admin')}</CardTitle>
            <CardDescription>{t('admin.register.adminHint')}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t('admin.register.adminName')}
              error={fieldError(errors.admin?.name?.message)}
            >
              <Input autoComplete="off" {...register('admin.name')} />
            </FormField>
            <FormField
              label={t('admin.register.adminEmail')}
              error={fieldError(errors.admin?.email?.message)}
            >
              <Input type="email" autoComplete="off" dir="ltr" {...register('admin.email')} />
            </FormField>
            <FormField
              label={t('admin.register.adminPassword')}
              hint={t('auth.resetSubtitle')}
              error={fieldError(errors.admin?.password?.message)}
              className="sm:col-span-2"
            >
              <Input type="password" autoComplete="new-password" {...register('admin.password')} />
            </FormField>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button variant="outline" asChild>
            <Link to="/admin/companies">{t('common.cancel')}</Link>
          </Button>
          <Button type="submit" loading={isLoading}>
            {t('admin.register.submit')}
          </Button>
        </div>
      </form>
    </div>
  );
}
