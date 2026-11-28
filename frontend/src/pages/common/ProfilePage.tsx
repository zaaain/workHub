import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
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
import { PageHeader } from '@/components/common/PageHeader';
import { notify } from '@/components/common/Toast';
import { useAuth } from '@/hooks/useAuth';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import { useTenant } from '@/hooks/useTenant';
import {
  useChangePasswordMutation,
  useUpdateProfileMutation,
} from '@/redux/containers/profile/profileApi';
import { optional } from '@/schemas/common';
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordValues,
  type ProfileValues,
} from '@/schemas/profile';
import type { UserDto } from '@/types/contracts';

function DetailsForm({ user }: { user: UserDto }) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [updateProfile, { isLoading }] = useUpdateProfileMutation();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, phone: user.phone ?? '' },
  });

  const onSubmit = handleSubmit(async ({ name, phone }) => {
    try {
      const phoneValue = optional(phone);
      const updated = await updateProfile({
        name,
        ...(phoneValue ? { phone: phoneValue } : {}),
      }).unwrap();
      reset({ name: updated.name, phone: updated.phone ?? '' });
      notify.success(t('profile.saved'));
    } catch (e) {
      applyServerErrors(e, setError, ['name', 'phone']);
    }
  });

  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <FormField label={t('profile.name')} error={fieldError(errors.name?.message)}>
        <Input autoComplete="name" {...register('name')} />
      </FormField>
      <FormField label={t('profile.email')} hint={t('profile.emailHint')}>
        <Input value={user.email} readOnly disabled dir="ltr" />
      </FormField>
      <FormField
        label={t('profile.phone')}
        hint={t('common.optional')}
        error={fieldError(errors.phone?.message)}
      >
        <Input type="tel" autoComplete="tel" dir="ltr" {...register('phone')} />
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" loading={isLoading} disabled={!isDirty}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [changePassword, { isLoading }] = useChangePasswordMutation();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      await changePassword({ currentPassword, newPassword }).unwrap();
      reset();
      notify.success(t('profile.passwordChanged'));
    } catch (e) {
      applyServerErrors(e, setError, ['currentPassword', 'newPassword']);
    }
  });

  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <FormField
        label={t('profile.currentPassword')}
        error={fieldError(errors.currentPassword?.message)}
      >
        <Input type="password" autoComplete="current-password" {...register('currentPassword')} />
      </FormField>
      <FormField
        label={t('auth.newPassword')}
        hint={t('auth.resetSubtitle')}
        error={fieldError(errors.newPassword?.message)}
      >
        <Input type="password" autoComplete="new-password" {...register('newPassword')} />
      </FormField>
      <FormField
        label={t('auth.confirmPassword')}
        error={fieldError(errors.confirmPassword?.message)}
      >
        <Input type="password" autoComplete="new-password" {...register('confirmPassword')} />
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" loading={isLoading}>
          {t('profile.updatePassword')}
        </Button>
      </div>
    </form>
  );
}

/** "My profile" for every portal: personal details and password. */
export default function ProfilePage() {
  const { t } = useTranslation();
  const { user, role } = useAuth();
  const { company } = useTenant();
  if (!user || !role) return null;

  return (
    <div className="grid max-w-4xl gap-6">
      <PageHeader title={t('nav.profile')} description={t('profile.subtitle')} />
      <Card>
        <CardContent className="flex flex-wrap items-center gap-4">
          <Avatar name={user.name} src={user.avatarUrl} className="size-14 text-lg" />
          <div className="grid min-w-0 gap-1">
            <span className="truncate text-lg font-semibold">{user.name}</span>
            <span className="truncate text-sm text-muted-foreground" dir="ltr">
              {user.email}
            </span>
          </div>
          <div className="ms-auto flex flex-wrap gap-2">
            <Badge variant="secondary">{t(`roles.${role}`)}</Badge>
            {company && <Badge variant="outline">{company.name}</Badge>}
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('profile.details')}</CardTitle>
            <CardDescription>{t('profile.detailsHint')}</CardDescription>
          </CardHeader>
          <CardContent>
            <DetailsForm key={user.id} user={user} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('profile.password')}</CardTitle>
            <CardDescription>{t('profile.passwordHint')}</CardDescription>
          </CardHeader>
          <CardContent>
            <PasswordForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
