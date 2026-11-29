import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CalendarClock, MessageSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/common/Avatar';
import type { TaskDto } from '@/types/contracts';
import { cn } from '@/utils/cn';
import { todayISO } from '@/utils/date';
import { formatDate } from '@/utils/format';

import { PRIORITY_CLASS, PRIORITY_ICON, TYPE_CLASS, TYPE_ICON } from './meta';

interface TaskCardProps {
  task: TaskDto;
  projectColor?: string | undefined;
  onOpen?: (task: TaskDto) => void;
  /** Rendered inside the DragOverlay (no sortable wiring). */
  overlay?: boolean;
}

export function TaskCardBody({ task, projectColor }: Pick<TaskCardProps, 'task' | 'projectColor'>) {
  const { t } = useTranslation();
  const TypeIcon = TYPE_ICON[task.type];
  const PriorityIcon = PRIORITY_ICON[task.priority];
  const overdue = task.status !== 'done' && task.dueDate !== null && task.dueDate < todayISO();
  return (
    <div className="grid gap-2">
      <div className="flex items-start gap-2">
        <TypeIcon
          className={cn('mt-0.5 size-4 shrink-0', TYPE_CLASS[task.type])}
          aria-label={t(`tasks.types.${task.type}`)}
        />
        <span
          className={cn(
            'text-sm leading-snug font-medium',
            task.status === 'done' && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
        </span>
      </div>
      {task.labels.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {task.labels.map((l) => (
            <span
              key={l}
              className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
            >
              {l}
            </span>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1 font-medium" dir="ltr">
          {projectColor && (
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: projectColor }}
              aria-hidden
            />
          )}
          {task.key}
        </span>
        <PriorityIcon
          className={cn('size-4', PRIORITY_CLASS[task.priority])}
          aria-label={t(`tasks.priorities.${task.priority}`)}
        />
        {task.points !== null && (
          <span className="rounded-full bg-muted px-1.5 tabular-nums" title={t('tasks.points')}>
            {task.points}
          </span>
        )}
        {task.dueDate && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5',
              overdue && 'font-medium text-destructive',
            )}
          >
            <CalendarClock className="size-3" aria-hidden />
            {formatDate(task.dueDate)}
          </span>
        )}
        {task.commentCount > 0 && (
          <span className="inline-flex items-center gap-0.5">
            <MessageSquare className="size-3" aria-hidden />
            {task.commentCount}
          </span>
        )}
        <span className="ms-auto">
          {task.assigneeName ? (
            <span title={task.assigneeName}>
              <Avatar name={task.assigneeName} className="size-6 text-[10px]" />
            </span>
          ) : (
            <span className="text-[11px]">{t('tasks.unassigned')}</span>
          )}
        </span>
      </div>
    </div>
  );
}

/** A draggable card on the board. Click (or Enter) opens it; drag (or Space + arrows) moves it. */
export function TaskCard({ task, projectColor, onOpen, overlay = false }: TaskCardProps) {
  const { t } = useTranslation();
  const sortable = useSortable({ id: task.id, data: { status: task.status }, disabled: overlay });
  const style = overlay
    ? undefined
    : { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition };
  return (
    <div
      ref={overlay ? undefined : sortable.setNodeRef}
      style={style}
      {...(overlay ? {} : sortable.attributes)}
      {...(overlay ? {} : sortable.listeners)}
      role="button"
      tabIndex={overlay ? -1 : 0}
      aria-roledescription={t('tasks.card')}
      aria-label={`${task.key}: ${task.title}`}
      data-testid={`task-${task.key}`}
      onClick={() => onOpen?.(task)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen?.(task);
        else sortable.listeners?.onKeyDown?.(e);
      }}
      className={cn(
        'cursor-grab touch-none rounded-lg border bg-card p-3 shadow-xs transition-shadow outline-none select-none hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing',
        sortable.isDragging && !overlay && 'opacity-40',
        overlay && 'rotate-1 shadow-lg',
      )}
    >
      <TaskCardBody task={task} projectColor={projectColor} />
    </div>
  );
}
