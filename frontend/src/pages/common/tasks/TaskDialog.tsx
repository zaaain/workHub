import { zodResolver } from '@hookform/resolvers/zod';
import { Send, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { NativeSelect } from '@/components/common/NativeSelect';
import { Skeleton } from '@/components/common/Skeleton';
import { notify } from '@/components/common/Toast';
import { useAuth, useHasPermission } from '@/hooks/useAuth';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useAddCommentMutation,
  useCreateTaskMutation,
  useDeleteTaskMutation,
  useGetTaskQuery,
  useUpdateTaskMutation,
} from '@/redux/containers/tasks/tasksApi';
import {
  commentSchema,
  splitLabels,
  taskSchema,
  type CommentValues,
  type TaskValues,
} from '@/schemas/tasks';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
  type DirectoryEntryDto,
  type ProjectDto,
  type TaskDetailDto,
  type TaskStatus,
} from '@/types/contracts';
import { formatDate, formatTime } from '@/utils/format';

const textareaClass =
  'min-h-24 w-full rounded-md border border-input bg-card px-3 py-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60 sm:text-sm';

function toValues(task: TaskDetailDto | null, status: TaskStatus): TaskValues {
  return {
    title: task?.title ?? '',
    description: task?.description ?? '',
    type: task?.type ?? 'task',
    status: task?.status ?? status,
    priority: task?.priority ?? 'medium',
    assigneeId: task?.assigneeId ?? '',
    dueDate: task?.dueDate ?? '',
    labels: task?.labels.join(', ') ?? '',
    points: task?.points ?? Number.NaN,
  };
}

function TaskForm({
  task,
  projectId,
  status,
  people,
  onDone,
}: {
  task: TaskDetailDto | null;
  projectId: string;
  status: TaskStatus;
  people: readonly DirectoryEntryDto[];
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const { user } = useAuth();
  const canWrite = useHasPermission('tasks:write');
  // Without tasks:write the assignee may only change the status.
  const statusOnly = !canWrite;
  const [create, createState] = useCreateTaskMutation();
  const [update, updateState] = useUpdateTaskMutation();
  const [remove, removeState] = useDeleteTaskMutation();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isDirty },
  } = useForm<TaskValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: toValues(task, status),
  });
  useEffect(() => {
    if (!task) setFocus('title');
  }, [task, setFocus]);

  const onSubmit = handleSubmit(async (v) => {
    try {
      if (statusOnly && task) {
        await update({ id: task.id, body: { status: v.status } }).unwrap();
      } else {
        const body = {
          title: v.title,
          description: v.description,
          type: v.type,
          status: v.status,
          priority: v.priority,
          assigneeId: v.assigneeId || null,
          dueDate: v.dueDate || null,
          labels: splitLabels(v.labels),
          points: Number.isNaN(v.points) ? null : v.points,
        };
        if (task) await update({ id: task.id, body }).unwrap();
        else {
          const created = await create({ projectId, ...body }).unwrap();
          notify.success(t('tasks.created', { key: created.key }));
        }
      }
      if (task) notify.success(t('common.saved'));
      onDone();
    } catch (e) {
      applyServerErrors(e, setError, [
        'title',
        'assigneeId',
        'dueDate',
        'labels',
        'points',
        'status',
      ]);
    }
  });

  const locked = statusOnly;
  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <FormField label={t('tasks.title')} error={fieldError(errors.title?.message)}>
        <Input disabled={locked} {...register('title')} />
      </FormField>
      <FormField label={t('tasks.description')} error={fieldError(errors.description?.message)}>
        <textarea className={textareaClass} disabled={locked} {...register('description')} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label={t('tasks.status')}>
          <NativeSelect
            disabled={statusOnly && task?.assigneeId !== user?.id}
            {...register('status')}
          >
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`tasks.statuses.${s}`)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label={t('tasks.type')}>
          <NativeSelect disabled={locked} {...register('type')}>
            {TASK_TYPES.map((s) => (
              <option key={s} value={s}>
                {t(`tasks.types.${s}`)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label={t('tasks.priority')}>
          <NativeSelect disabled={locked} {...register('priority')}>
            {TASK_PRIORITIES.map((s) => (
              <option key={s} value={s}>
                {t(`tasks.priorities.${s}`)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label={t('tasks.assignee')} error={fieldError(errors.assigneeId?.message)}>
          <NativeSelect disabled={locked} {...register('assigneeId')}>
            <option value="">{t('tasks.unassigned')}</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label={t('tasks.dueDate')} error={fieldError(errors.dueDate?.message)}>
          <Input type="date" dir="ltr" disabled={locked} {...register('dueDate')} />
        </FormField>
        <FormField label={t('tasks.points')} error={fieldError(errors.points?.message)}>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            dir="ltr"
            disabled={locked}
            {...register('points', { valueAsNumber: true })}
          />
        </FormField>
      </div>
      <FormField
        label={t('tasks.labels')}
        hint={t('tasks.labelsHint')}
        error={fieldError(errors.labels?.message)}
      >
        <Input disabled={locked} {...register('labels')} />
      </FormField>
      <div className="flex flex-wrap justify-between gap-2">
        {task && canWrite ? (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive"
            onClick={() => {
              setConfirmDelete(true);
            }}
          >
            <Trash2 aria-hidden /> {t('common.delete')}
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            loading={createState.isLoading || updateState.isLoading}
            disabled={Boolean(task) && !isDirty}
          >
            {task ? t('common.save') : t('tasks.create')}
          </Button>
        </div>
      </div>
      {task && (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={t('tasks.deleteTitle', { key: task.key })}
          confirmLabel={t('common.delete')}
          cancelLabel={t('common.cancel')}
          destructive
          loading={removeState.isLoading}
          onConfirm={async () => {
            try {
              await remove(task.id).unwrap();
              notify.success(t('tasks.deleted', { key: task.key }));
              onDone();
            } catch (e) {
              notify.apiError(e);
            }
          }}
        />
      )}
    </form>
  );
}

function Comments({ task }: { task: TaskDetailDto }) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [add, { isLoading }] = useAddCommentMutation();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CommentValues>({ resolver: zodResolver(commentSchema), defaultValues: { body: '' } });
  const onSubmit = handleSubmit(async ({ body }) => {
    try {
      await add({ id: task.id, body }).unwrap();
      reset();
    } catch (e) {
      applyServerErrors(e, setError, ['body']);
    }
  });
  return (
    <section className="grid gap-3 border-t pt-4" aria-label={t('tasks.comments')}>
      <h3 className="font-semibold">{t('tasks.comments')}</h3>
      {task.comments.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('tasks.noComments')}</p>
      )}
      <ul className="grid gap-3">
        {task.comments.map((c) => (
          <li key={c.id} className="flex gap-2">
            <Avatar name={c.authorName} className="size-7 text-xs" />
            <div className="grid gap-0.5">
              <span className="text-xs text-muted-foreground">
                <strong className="text-foreground">{c.authorName}</strong> ·{' '}
                {formatDate(c.createdAt.slice(0, 10))} {formatTime(c.createdAt)}
              </span>
              {/* Plain text only: React escapes it; newlines kept. */}
              <p className="text-sm whitespace-pre-wrap" dir="auto">
                {c.body}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <form className="flex items-start gap-2" onSubmit={(e) => void onSubmit(e)} noValidate>
        <div className="grid flex-1 gap-1">
          <Input
            placeholder={t('tasks.addComment')}
            aria-label={t('tasks.addComment')}
            {...register('body')}
          />
          {errors.body?.message && (
            <p role="alert" className="text-sm text-destructive">
              {fieldError(errors.body.message)}
            </p>
          )}
        </div>
        <Button type="submit" size="icon" loading={isLoading} aria-label={t('tasks.addComment')}>
          <Send aria-hidden />
        </Button>
      </form>
    </section>
  );
}

export interface TaskDialogTarget {
  taskId?: string;
  projectId: string;
  status: TaskStatus;
}

/** Create a task, or view / edit one with its comments. */
export function TaskDialog({
  target,
  projects,
  people,
  onClose,
}: {
  target: TaskDialogTarget | null;
  projects: readonly ProjectDto[];
  people: readonly DirectoryEntryDto[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { data, isFetching } = useGetTaskQuery(target?.taskId ?? '', { skip: !target?.taskId });
  const project = projects.find((p) => p.id === (data?.projectId ?? target?.projectId));
  const editing = Boolean(target?.taskId);
  return (
    <Modal
      open={target !== null}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={
        editing
          ? data
            ? `${data.key} · ${data.title}`
            : t('app.loading')
          : t('tasks.newTitle', { project: project?.name ?? '' })
      }
      {...(editing && data
        ? {
            description: t('tasks.reportedBy', {
              name: data.reporterName,
              date: formatDate(data.createdAt.slice(0, 10)),
            }),
          }
        : {})}
      closeLabel={t('common.close')}
      size="lg"
    >
      {target &&
        (editing ? (
          !data || (isFetching && data.id !== target.taskId) ? (
            <Skeleton className="h-80" />
          ) : (
            <div className="grid gap-4">
              <TaskForm
                key={`${data.id}${data.updatedAt}`}
                task={data}
                projectId={data.projectId}
                status={data.status}
                people={people}
                onDone={onClose}
              />
              <Comments task={data} />
            </div>
          )
        ) : (
          <TaskForm
            task={null}
            projectId={target.projectId}
            status={target.status}
            people={people}
            onDone={onClose}
          />
        ))}
    </Modal>
  );
}
