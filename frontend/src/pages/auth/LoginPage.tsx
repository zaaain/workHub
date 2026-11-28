import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@/components/common/Button';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { env } from '@/config/env';
import { useAuth } from '@/hooks/useAuth';
import { useFieldError } from '@/hooks/useFieldError';
import { toApiError } from '@/redux/api/errors';
import { useLoginMutation } from '@/redux/containers/auth/authApi';
import { loginSchema, type LoginValues } from '@/schemas/auth';

const DEMO_ACCOUNTS = [
  ['superadmin@workhub.test', 'Super Admin'],
  ['support@workhub.test', 'Support'],
  ['admin@acme.test', 'Acme · Admin'],
  ['hr@acme.test', 'Acme · HR'],
  ['accounts@acme.test', 'Acme · Accountant'],
  ['lead@acme.test', 'Acme · Team Lead'],
  ['employee@acme.test', 'Acme · Employee'],
  ['admin@beta.test', 'Beta · Admin'],
] as const;

export default function LoginPage() {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const { reason } = useAuth();
  const [login, { isLoading }] = useLoginMutation();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await login(values).unwrap();
      // On success the session changes and GuestRoute redirects to the right portal.
    } catch (e) {
      const err = toApiError(e);
      if (err.status === 422 && err.fields) {
        for (const [field, message] of Object.entries(err.fields)) {
          if (field === 'email' || field === 'password') setError(field, { message });
        }
        return;
      }
      setError('root', {
        message: err.status === 401 ? t('auth.invalidCredentials') : err.message,
      });
    }
  });

  const showDemo = env.VITE_APP_ENV !== 'production';

  return (
    <AuthLayout title={t('auth.signInTitle')} subtitle={t('auth.signInSubtitle')}>
      {reason === 'expired' && !errors.root && (
        <p
          role="status"
          className="mb-4 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm"
        >
          {t('auth.sessionExpired')}
        </p>
      )}
      {errors.root?.message && (
        <p
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errors.root.message}
        </p>
      )}
      <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
        <FormField label={t('auth.email')} error={fieldError(errors.email?.message)}>
          <Input type="email" autoComplete="username" inputMode="email" {...register('email')} />
        </FormField>
        <FormField label={t('auth.password')} error={fieldError(errors.password?.message)}>
          <Input type="password" autoComplete="current-password" {...register('password')} />
        </FormField>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">
            {t('auth.forgotPassword')}
          </Link>
        </div>
        <Button type="submit" size="lg" loading={isLoading} className="w-full">
          {t('auth.signIn')}
        </Button>
      </form>

      {showDemo && (
        <section
          className="mt-8 rounded-lg border border-dashed p-4"
          aria-labelledby="demo-accounts"
        >
          <h2 id="demo-accounts" className="mb-1 text-sm font-medium">
            {t('auth.demoAccounts')}
          </h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Password: <code className="font-mono">Password@123</code>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_ACCOUNTS.map(([email, label]) => (
              <Button
                key={email}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setValue('email', email, { shouldValidate: true });
                  setValue('password', 'Password@123', { shouldValidate: true });
                }}
              >
                {label}
              </Button>
            ))}
          </div>
        </section>
      )}
    </AuthLayout>
  );
}
