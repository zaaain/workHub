import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';
import { Checkbox } from '@/components/common/Checkbox';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { notify } from '@/components/common/Toast';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import { useCreateProjectMutation } from '@/redux/containers/tasks/tasksApi';
import { projectSchema, type ProjectValues } from '@/schemas/tasks';
import type { DirectoryEntryDto, ProjectDto } from '@/types/contracts';

function ProjectForm({
  people,
  onDone,
}: {
  people: readonly DirectoryEntryDto[];
  onDone: (p?: ProjectDto) => void;
}) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [create, { isLoading }] = useCreateProjectMutation();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<ProjectValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: { key: '', name: '', description: '', color: '#7c3aed', memberIds: [] },
  });
  const onSubmit = handleSubmit(async (values) => {
    try {
      const project = await create(values).unwrap();
      notify.success(t('tasks.projectCreated', { name: project.name }));
      onDone(project);
    } catch (e) {
      applyServerErrors(e, setError, ['key', 'name', 'color']);
    }
  });
  const name = register('name', {
    onBlur: () => {
      if (!getValues('key')) {
        const key = getValues('name')
          .split(/\s+/)
          .map((w) => w.charAt(0))
          .join('')
          .toUpperCase()
          .replace(/[^A-Z]/g, '')
          .slice(0, 4);
        if (key.length >= 2) setValue('key', key, { shouldValidate: true });
      }
    },
  });
  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem_5rem]">
        <FormField label={t('tasks.projectName')} error={fieldError(errors.name?.message)}>
          <Input {...name} />
        </FormField>
        <FormField label={t('tasks.projectKey')} error={fieldError(errors.key?.message)}>
          <Input
            dir="ltr"
            className="uppercase"
            {...register('key', { setValueAs: (v: string) => v.toUpperCase() })}
          />
        </FormField>
        <FormField label={t('tasks.color')}>
          <Input type="color" className="h-10 p-1" {...register('color')} />
        </FormField>
      </div>
      <FormField label={t('tasks.description')} error={fieldError(errors.description?.message)}>
        <Input {...register('description')} />
      </FormField>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">{t('tasks.members')}</legend>
        <div className="grid max-h-48 gap-2 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <Checkbox value={p.id} {...register('memberIds')} />
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            onDone();
          }}
        >
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={isLoading}>
          {t('tasks.createProject')}
        </Button>
      </div>
    </form>
  );
}

export function ProjectDialog({
  open,
  people,
  onClose,
}: {
  open: boolean;
  people: readonly DirectoryEntryDto[];
  onClose: (created?: ProjectDto) => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={t('tasks.newProject')}
      description={t('tasks.newProjectHint')}
      closeLabel={t('common.close')}
      size="lg"
    >
      {open && <ProjectForm people={people} onDone={onClose} />}
    </Modal>
  );
}
