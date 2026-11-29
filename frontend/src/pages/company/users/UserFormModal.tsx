import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { NativeSelect } from '@/components/common/NativeSelect';
import { notify } from '@/components/common/Toast';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useCreateUserMutation,
  useDeleteUserMutation,
  useUpdateUserMutation,
} from '@/redux/containers/users/usersApi';
import { optional } from '@/schemas/common';
import {
  ASSIGNABLE_ROLES,
  createUserSchema,
  editUserSchema,
  type CreateUserValues,
  type EditUserValues,
} from '@/schemas/user';
import { USER_STATUSES, type CompanyUserDto } from '@/types/contracts';

function RoleOptions() {
  const { t } = useTranslation();
  return (
    <>
      {ASSIGNABLE_ROLES.map((role) => (
        <option key={role} value={role}>
          {t(`roles.${role}`)}
        </option>
      ))}
    </>
  );
}

function CreateUserForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [createUser, { isLoading }] = useCreateUserMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { name: '', email: '', phone: '', role: 'EMPLOYEE', password: '' },
  });

  const onSubmit = handleSubmit(async ({ phone, ...values }) => {
    try {
      const phoneValue = optional(phone);
      const user = await createUser({
        ...values,
        ...(phoneValue ? { phone: phoneValue } : {}),
      }).unwrap();
      notify.success(t('company.users.created', { name: user.name }));
      onDone();
    } catch (e) {
      applyServerErrors(e, setError, ['name', 'email', 'phone', 'role', 'password']);
    }
  });

  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <FormField label={t('company.users.name')} error={fieldError(errors.name?.message)}>
        <Input autoComplete="off" {...register('name')} />
      </FormField>
      <FormField label={t('company.users.email')} error={fieldError(errors.email?.message)}>
        <Input type="email" autoComplete="off" dir="ltr" {...register('email')} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label={t('company.users.phone')}
          hint={t('common.optional')}
          error={fieldError(errors.phone?.message)}
        >
          <Input type="tel" dir="ltr" {...register('phone')} />
        </FormField>
        <FormField label={t('company.users.role')} error={fieldError(errors.role?.message)}>
          <NativeSelect {...register('role')}>
            <RoleOptions />
          </NativeSelect>
        </FormField>
      </div>
      <FormField
        label={t('company.users.password')}
        hint={t('company.users.passwordHint')}
        error={fieldError(errors.password?.message)}
      >
        <Input type="password" autoComplete="new-password" {...register('password')} />
      </FormField>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={isLoading}>
          {t('company.users.add')}
        </Button>
      </div>
    </form>
  );
}

function EditUserForm({
  user,
  isSelf,
  onDone,
}: {
  user: CompanyUserDto;
  isSelf: boolean;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [updateUser, { isLoading }] = useUpdateUserMutation();
  const [deleteUser, { isLoading: deleting }] = useDeleteUserMutation();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EditUserValues>({
    resolver: zodResolver(editUserSchema),
    defaultValues: {
      name: user.name,
      phone: user.phone ?? '',
      role: (ASSIGNABLE_ROLES as readonly string[]).includes(user.role)
        ? (user.role as EditUserValues['role'])
        : 'EMPLOYEE',
      status: user.status,
    },
  });

  const onSubmit = handleSubmit(async ({ phone, ...values }) => {
    try {
      await updateUser({ id: user.id, body: { ...values, phone: phone.trim() } }).unwrap();
      notify.success(t('common.saved'));
      onDone();
    } catch (e) {
      applyServerErrors(e, setError, ['name', 'phone', 'role', 'status']);
    }
  });

  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <FormField label={t('company.users.email')} hint={t('profile.emailHint')}>
        <Input value={user.email} readOnly disabled dir="ltr" />
      </FormField>
      <FormField label={t('company.users.name')} error={fieldError(errors.name?.message)}>
        <Input {...register('name')} />
      </FormField>
      <FormField
        label={t('company.users.phone')}
        hint={t('common.optional')}
        error={fieldError(errors.phone?.message)}
      >
        <Input type="tel" dir="ltr" {...register('phone')} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('company.users.role')} error={fieldError(errors.role?.message)}>
          <NativeSelect disabled={isSelf} {...register('role')}>
            <RoleOptions />
          </NativeSelect>
        </FormField>
        <FormField label={t('company.users.status')} error={fieldError(errors.status?.message)}>
          <NativeSelect disabled={isSelf} {...register('status')}>
            {USER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>
      <div className="flex flex-wrap justify-between gap-2 pt-2">
        {!isSelf ? (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive"
            onClick={() => {
              setConfirmDelete(true);
            }}
          >
            <Trash2 aria-hidden /> {t('company.users.delete')}
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={isLoading}>
            {t('common.save')}
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('company.users.deleteTitle', { name: user.name })}
        description={t('company.users.deleteBody')}
        confirmLabel={t('company.users.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={deleting}
        onConfirm={async () => {
          try {
            await deleteUser(user.id).unwrap();
            notify.success(t('company.users.deleted', { name: user.name }));
            onDone();
          } catch (e) {
            notify.apiError(e);
          }
        }}
      />
    </form>
  );
}

interface UserFormModalProps {
  /** `null` = closed, `'new'` = create, a user = edit. */
  target: CompanyUserDto | 'new' | null;
  currentUserId: string | undefined;
  onClose: () => void;
}

export function UserFormModal({ target, currentUserId, onClose }: UserFormModalProps) {
  const { t } = useTranslation();
  const editing = target !== null && target !== 'new' ? target : null;
  return (
    <Modal
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={
        editing
          ? t('company.users.editTitle', { name: editing.name })
          : t('company.users.createTitle')
      }
      description={editing ? undefined : t('company.users.createDesc')}
      closeLabel={t('common.close')}
    >
      {editing ? (
        <EditUserForm
          key={editing.id}
          user={editing}
          isSelf={editing.id === currentUserId}
          onDone={onClose}
        />
      ) : (
        target === 'new' && <CreateUserForm onDone={onClose} />
      )}
    </Modal>
  );
}
