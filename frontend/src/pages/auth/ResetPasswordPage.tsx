import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/common/Button';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { useFieldError } from '@/hooks/useFieldError';
import { toApiError } from '@/redux/api/errors';
import { useResetPasswordMutation } from '@/redux/containers/auth/authApi';
import { resetPasswordSchema, type ResetPasswordValues } from '@/schemas/auth';

export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [done, setDone] = useState(false);
  const [reset, { isLoading }] = useResetPasswordMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    try {
      await reset({ token, password }).unwrap();
      setDone(true);
    } catch (e) {
      const err = toApiError(e);
      setError(err.fields?.password ? 'password' : 'root', {
        message: err.fields?.password ?? err.message,
      });
    }
  });

  return (
    <AuthLayout title={t('auth.resetTitle')} subtitle={t('auth.resetSubtitle')}>
      {done ? (
        <div role="status" className="grid gap-4 rounded-lg border bg-card p-5 text-sm">
          <CheckCircle2 className="size-6 text-success" aria-hidden />
          <p>{t('auth.resetDone')}</p>
          <Button asChild>
            <Link to="/login">{t('auth.signIn')}</Link>
          </Button>
        </div>
      ) : (
        <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
          {(errors.root?.message ?? !token) && (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {errors.root?.message ?? 'This reset link is invalid. Request a new one.'}
            </p>
          )}
          <FormField label={t('auth.newPassword')} error={fieldError(errors.password?.message)}>
            <Input type="password" autoComplete="new-password" {...register('password')} />
          </FormField>
          <FormField
            label={t('auth.confirmPassword')}
            error={fieldError(errors.confirmPassword?.message)}
          >
            <Input type="password" autoComplete="new-password" {...register('confirmPassword')} />
          </FormField>
          <Button type="submit" size="lg" loading={isLoading} disabled={!token} className="w-full">
            {t('auth.resetPassword')}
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
