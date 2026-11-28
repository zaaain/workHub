import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@/components/common/Button';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { useFieldError } from '@/hooks/useFieldError';
import { toApiError } from '@/redux/api/errors';
import { useForgotPasswordMutation } from '@/redux/containers/auth/authApi';
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/schemas/auth';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [forgot, { isLoading }] = useForgotPasswordMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await forgot(values).unwrap();
      setSentTo(values.email);
    } catch (e) {
      const err = toApiError(e);
      setError(err.fields?.email ? 'email' : 'root', { message: err.fields?.email ?? err.message });
    }
  });

  return (
    <AuthLayout title={t('auth.forgotTitle')} subtitle={t('auth.forgotSubtitle')}>
      {sentTo ? (
        <div role="status" className="grid gap-4 rounded-lg border bg-card p-5 text-sm">
          <MailCheck className="size-6 text-success" aria-hidden />
          <p>{t('auth.linkSent', { email: sentTo })}</p>
        </div>
      ) : (
        <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
          {errors.root?.message && (
            <p role="alert" className="text-sm text-destructive">
              {errors.root.message}
            </p>
          )}
          <FormField label={t('auth.email')} error={fieldError(errors.email?.message)}>
            <Input type="email" autoComplete="email" {...register('email')} />
          </FormField>
          <Button type="submit" size="lg" loading={isLoading} className="w-full">
            {t('auth.sendLink')}
          </Button>
        </form>
      )}
      <Link
        to="/login"
        className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> {t('auth.backToLogin')}
      </Link>
    </AuthLayout>
  );
}
