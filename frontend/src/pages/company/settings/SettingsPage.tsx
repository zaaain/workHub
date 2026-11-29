import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Clock3, Palette } from 'lucide-react';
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
import { FilePicker } from '@/components/common/FilePicker';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/common/Tabs';
import { notify } from '@/components/common/Toast';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useGetSettingsQuery,
  useUpdateSettingsMutation,
  useUploadLogoMutation,
} from '@/redux/containers/settings/settingsApi';
import {
  companyProfileSchema,
  policiesSchema,
  type CompanyProfileValues,
  type PoliciesValues,
} from '@/schemas/settings';
import { LOGO_MAX_BYTES, LOGO_MIME_TYPES, type CompanySettingsDto } from '@/types/contracts';

function SaveBar({ loading, dirty }: { loading: boolean; dirty: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="flex justify-end">
      <Button type="submit" loading={loading} disabled={!dirty}>
        {t('common.save')}
      </Button>
    </div>
  );
}

function ProfileForm({ settings }: { settings: CompanySettingsDto }) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [update, { isLoading }] = useUpdateSettingsMutation();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<CompanyProfileValues>({
    resolver: zodResolver(companyProfileSchema),
    defaultValues: {
      name: settings.name,
      slogan: settings.slogan,
      ntn: settings.ntn,
      taxNumber: settings.taxNumber,
      address: settings.address,
      phone: settings.phone,
      email: settings.email,
      website: settings.website,
      primaryColor: settings.primaryColor,
    },
  });
  const onSubmit = handleSubmit(async (values) => {
    try {
      const next = await update(values).unwrap();
      reset({ ...values, primaryColor: next.primaryColor });
      notify.success(t('common.saved'));
    } catch (e) {
      applyServerErrors(e, setError, Object.keys(values) as (keyof CompanyProfileValues)[]);
    }
  });
  const field = (
    name: keyof CompanyProfileValues,
    label: string,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <FormField label={label} error={fieldError(errors[name]?.message)}>
      <Input {...props} {...register(name)} />
    </FormField>
  );
  return (
    <form className="grid gap-6" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        {field('name', t('settings.name'), { autoComplete: 'organization' })}
        {field('slogan', t('settings.slogan'))}
        {field('ntn', t('settings.ntn'), { dir: 'ltr' })}
        {field('taxNumber', t('settings.taxNumber'), { dir: 'ltr' })}
        {field('phone', t('settings.phone'), { type: 'tel', dir: 'ltr' })}
        {field('email', t('settings.email'), { type: 'email', dir: 'ltr' })}
        {field('website', t('settings.website'), {
          type: 'url',
          dir: 'ltr',
          placeholder: 'https://',
        })}
        <FormField label={t('settings.color')} error={fieldError(errors.primaryColor?.message)}>
          <Input type="color" className="h-10 p-1" {...register('primaryColor')} />
        </FormField>
        <div className="sm:col-span-2">{field('address', t('settings.address'))}</div>
      </div>
      <SaveBar loading={isLoading} dirty={isDirty} />
    </form>
  );
}

function LogoCard({ settings }: { settings: CompanySettingsDto }) {
  const { t } = useTranslation();
  const [upload, { isLoading }] = useUploadLogoMutation();
  return (
    <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
      <img
        src={settings.logoUrl}
        alt={t('settings.logo')}
        className="size-24 rounded-xl border bg-card object-contain"
        data-testid="company-logo"
      />
      <FilePicker
        accept={LOGO_MIME_TYPES}
        maxBytes={LOGO_MAX_BYTES}
        hint={t('settings.logoHint')}
        disabled={isLoading}
        onFile={(file) => {
          void upload(file)
            .unwrap()
            .then(() => {
              notify.success(t('settings.logoSaved'));
            })
            .catch((e: unknown) => {
              notify.apiError(e);
            });
        }}
      />
    </div>
  );
}

function PoliciesForm({ settings }: { settings: CompanySettingsDto }) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [update, { isLoading }] = useUpdateSettingsMutation();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<PoliciesValues>({
    resolver: zodResolver(policiesSchema),
    defaultValues: {
      workStart: settings.workStart,
      graceMinutes: settings.graceMinutes,
      leavePolicy: settings.leavePolicy,
      latesPerDeduction: settings.latesPerDeduction,
    },
  });
  const onSubmit = handleSubmit(async (values) => {
    try {
      await update(values).unwrap();
      reset(values);
      notify.success(t('common.saved'));
    } catch (e) {
      applyServerErrors(e, setError, ['workStart', 'graceMinutes', 'latesPerDeduction']);
    }
  });
  const num = { type: 'number', inputMode: 'numeric', min: 0, dir: 'ltr' } as const;
  return (
    <form className="grid gap-6" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label={t('settings.workStart')} error={fieldError(errors.workStart?.message)}>
          <Input type="time" dir="ltr" {...register('workStart')} />
        </FormField>
        <FormField
          label={t('settings.grace')}
          hint={t('settings.graceHint')}
          error={fieldError(errors.graceMinutes?.message)}
        >
          <Input {...num} {...register('graceMinutes', { valueAsNumber: true })} />
        </FormField>
        <FormField
          label={t('settings.lates')}
          hint={t('settings.latesHint')}
          error={fieldError(errors.latesPerDeduction?.message)}
        >
          <Input {...num} {...register('latesPerDeduction', { valueAsNumber: true })} />
        </FormField>
      </div>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-medium">{t('settings.leavePolicy')}</legend>
        {(['annual', 'sick', 'casual'] as const).map((k) => (
          <FormField
            key={k}
            label={t(`leave.types.${k}`)}
            error={fieldError(errors.leavePolicy?.[k]?.message)}
          >
            <Input {...num} {...register(`leavePolicy.${k}`, { valueAsNumber: true })} />
          </FormField>
        ))}
      </fieldset>
      <SaveBar loading={isLoading} dirty={isDirty} />
    </form>
  );
}

export default function SettingsPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useGetSettingsQuery();
  if (isError) return <QueryError error={error} onRetry={() => void refetch()} />;
  return (
    <div className="grid max-w-4xl gap-6">
      <PageHeader title={t('nav.settings')} description={t('settings.subtitle')} />
      {isLoading || !data ? (
        <Skeleton className="h-96" />
      ) : (
        <Tabs defaultValue="profile">
          <TabsList>
            <TabsTrigger value="profile">
              <Building2 aria-hidden /> {t('settings.profile')}
            </TabsTrigger>
            <TabsTrigger value="branding">
              <Palette aria-hidden /> {t('settings.logo')}
            </TabsTrigger>
            <TabsTrigger value="policies">
              <Clock3 aria-hidden /> {t('settings.policies')}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="profile">
            <Card>
              <CardHeader>
                <CardTitle>{t('settings.profile')}</CardTitle>
                <CardDescription>{t('settings.profileHint')}</CardDescription>
              </CardHeader>
              <CardContent>
                <ProfileForm settings={data} />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="branding">
            <Card>
              <CardHeader>
                <CardTitle>{t('settings.logo')}</CardTitle>
                <CardDescription>{t('settings.logoDesc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <LogoCard settings={data} />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="policies">
            <Card>
              <CardHeader>
                <CardTitle>{t('settings.policies')}</CardTitle>
                <CardDescription>{t('settings.policiesHint')}</CardDescription>
              </CardHeader>
              <CardContent>
                <PoliciesForm settings={data} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
