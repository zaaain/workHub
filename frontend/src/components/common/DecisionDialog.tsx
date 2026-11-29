import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { toApiError } from '@/redux/api/errors';

import { Button } from './Button';
import { FormAlert } from './FormAlert';
import { FormField } from './FormField';
import { Input } from './Input';
import { Modal } from './Modal';

const schema = z.object({ note: z.string().trim().max(500, 'validation.tooLong') });
type Values = z.infer<typeof schema>;

export interface DecisionDialogProps {
  /** null = closed. */
  decision: 'approve' | 'reject' | null;
  title: string;
  description?: string;
  loading?: boolean;
  onClose: () => void;
  /** Throw to keep the dialog open (the error is shown inside it). */
  onSubmit: (note: string) => Promise<void>;
}

/** Approve / reject with an optional note (leave requests, module requests). */
export function DecisionDialog({
  decision,
  title,
  description,
  loading,
  onClose,
  onSubmit,
}: DecisionDialogProps) {
  const { t } = useTranslation();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { note: '' } });

  const submit = handleSubmit(async ({ note }) => {
    try {
      await onSubmit(note);
      reset();
    } catch (e) {
      setError('root', { message: toApiError(e).message });
    }
  });

  return (
    <Modal
      open={decision !== null}
      onOpenChange={(open) => {
        if (!open) {
          reset();
          onClose();
        }
      }}
      title={title}
      {...(description ? { description } : {})}
      closeLabel={t('common.close')}
      size="sm"
    >
      <form className="grid gap-4" onSubmit={(e) => void submit(e)} noValidate>
        <FormAlert message={errors.root?.message} />
        <FormField
          label={t('common.note')}
          hint={t('common.optional')}
          error={errors.note?.message ? t(errors.note.message as 'validation.tooLong') : undefined}
        >
          <Input autoComplete="off" {...register('note')} />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant={decision === 'reject' ? 'destructive' : 'default'}
            loading={loading}
          >
            {decision === 'reject' ? t('common.reject') : t('common.approve')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
