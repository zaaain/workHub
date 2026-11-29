import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { zodResolver } from '@hookform/resolvers/zod';
import { FolderPlus, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { Checkbox } from '@/components/common/Checkbox';
import { Input } from '@/components/common/Input';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { notify } from '@/components/common/Toast';
import { useAuth, useHasPermission } from '@/hooks/useAuth';
import {
  useCreateTaskMutation,
  useGetProjectsQuery,
  useGetTasksQuery,
  useMoveTaskMutation,
  type TaskQuery,
} from '@/redux/containers/tasks/tasksApi';
import { useGetDirectoryQuery } from '@/redux/containers/users/usersApi';
import { quickTaskSchema, type QuickTaskValues } from '@/schemas/tasks';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type ProjectDto,
  type TaskDto,
  type TaskPriority,
  type TaskStatus,
} from '@/types/contracts';
import { column } from '@/utils/board';
import { cn } from '@/utils/cn';

import { ProjectDialog } from './ProjectDialog';
import { TaskCard, TaskCardBody } from './TaskCard';
import { TaskDialog, type TaskDialogTarget } from './TaskDialog';

const COLUMN_ACCENT: Record<TaskStatus, string> = {
  backlog: 'bg-muted-foreground/40',
  todo: 'bg-chart-1',
  in_progress: 'bg-chart-4',
  review: 'bg-chart-6',
  done: 'bg-success',
};

function QuickAdd({ projectId, status }: { projectId: string; status: TaskStatus }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [create, { isLoading }] = useCreateTaskMutation();
  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors },
  } = useForm<QuickTaskValues>({
    resolver: zodResolver(quickTaskSchema),
    defaultValues: { title: '' },
  });
  // The field appears because the user asked for it, so move focus into it.
  useEffect(() => {
    if (open) setFocus('title');
  }, [open, setFocus]);
  if (!open)
    return (
      <Button
        variant="ghost"
        size="sm"
        className="justify-start text-muted-foreground"
        onClick={() => {
          setOpen(true);
        }}
      >
        <Plus aria-hidden /> {t('tasks.quickAdd')}
      </Button>
    );
  const onSubmit = handleSubmit(async ({ title }) => {
    try {
      const task = await create({
        projectId,
        title,
        type: 'task',
        priority: 'medium',
        status,
      }).unwrap();
      notify.success(t('tasks.created', { key: task.key }));
      reset();
    } catch (e) {
      notify.apiError(e);
    }
  });
  return (
    <form className="grid gap-1" onSubmit={(e) => void onSubmit(e)} noValidate>
      <Input
        placeholder={t('tasks.quickPlaceholder')}
        aria-label={t('tasks.quickAdd')}
        aria-invalid={Boolean(errors.title) || undefined}
        disabled={isLoading}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
        {...register('title', {
          onBlur: (e: React.FocusEvent<HTMLInputElement>) => {
            if (!e.target.value) setOpen(false);
          },
        })}
      />
      {errors.title && <span className="text-xs text-destructive">{t('validation.titleMin')}</span>}
    </form>
  );
}

function Column({
  status,
  tasks,
  projects,
  quickAddProject,
  onOpen,
}: {
  status: TaskStatus;
  tasks: TaskDto[];
  projects: Map<string, ProjectDto>;
  quickAddProject: string | null;
  onOpen: (task: TaskDto) => void;
}) {
  const { t } = useTranslation();
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}`, data: { status } });
  const points = tasks.reduce((s, x) => s + (x.points ?? 0), 0);
  return (
    <section
      ref={setNodeRef}
      aria-label={t(`tasks.statuses.${status}`)}
      data-testid={`column-${status}`}
      className={cn(
        'flex max-h-[calc(100dvh-16rem)] min-h-64 w-72 shrink-0 flex-col gap-2 rounded-xl bg-muted/60 p-2 transition-colors sm:w-80',
        isOver && 'bg-primary/10 ring-2 ring-primary/40',
      )}
    >
      <header className="flex items-center gap-2 px-1 py-1">
        <span className={cn('size-2 rounded-full', COLUMN_ACCENT[status])} aria-hidden />
        <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {t(`tasks.statuses.${status}`)}
        </h2>
        <span
          className="rounded-full bg-card px-2 text-xs tabular-nums"
          data-testid={`count-${status}`}
        >
          {tasks.length}
        </span>
        {points > 0 && (
          <span className="ms-auto text-xs text-muted-foreground">
            {t('tasks.pointsShort', { count: points })}
          </span>
        )}
      </header>
      <SortableContext items={tasks.map((x) => x.id)} strategy={verticalListSortingStrategy}>
        <div className="grid gap-2 overflow-y-auto p-0.5">
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              projectColor={projects.get(task.projectId)?.color}
              onOpen={onOpen}
            />
          ))}
          {tasks.length === 0 && (
            <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
              {t('tasks.dropHere')}
            </p>
          )}
        </div>
      </SortableContext>
      {quickAddProject && (
        <Can permission="tasks:write">
          <QuickAdd projectId={quickAddProject} status={status} />
        </Can>
      )}
    </section>
  );
}

/** Jira-style board: projects, filters, drag-and-drop columns, task details and comments. */
export default function TaskBoardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const inEmployeePortal = useLocation().pathname.startsWith('/me');
  const canWrite = useHasPermission('tasks:write');
  const [projectId, setProjectId] = useState('');
  const [mine, setMine] = useState(inEmployeePortal);
  const [query, setQuery] = useState('');
  const [assignee, setAssignee] = useState('');
  const [priority, setPriority] = useState<TaskPriority | ''>('');
  const board: TaskQuery = { ...(projectId ? { projectId } : {}), ...(mine ? { mine: true } : {}) };

  const projectsQuery = useGetProjectsQuery();
  const tasksQuery = useGetTasksQuery(board);
  const { data: people = [] } = useGetDirectoryQuery();
  const [move] = useMoveTaskMutation();
  const [active, setActive] = useState<TaskDto | null>(null);
  const [dialog, setDialog] = useState<TaskDialogTarget | null>(null);
  const [newProject, setNewProject] = useState(false);

  const projects = useMemo(
    () => new Map((projectsQuery.data ?? []).map((p) => [p.id, p])),
    [projectsQuery.data],
  );
  const tasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (tasksQuery.data ?? []).filter(
      (x) =>
        (!assignee || (assignee === 'none' ? !x.assigneeId : x.assigneeId === assignee)) &&
        (!priority || x.priority === priority) &&
        (!q ||
          x.title.toLowerCase().includes(q) ||
          x.key.toLowerCase().includes(q) ||
          x.labels.some((l) => l.toLowerCase().includes(q))),
    );
  }, [tasksQuery.data, query, assignee, priority]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const canMove = (task: TaskDto) => canWrite || task.assigneeId === user?.id;

  const onDragStart = ({ active: a }: DragStartEvent) => {
    setActive(tasks.find((x) => x.id === a.id) ?? null);
  };

  const onDragEnd = ({ active: a, over }: DragEndEvent) => {
    setActive(null);
    const task = tasks.find((x) => x.id === a.id);
    if (!task || !over) return;
    if (!canMove(task)) {
      notify.error(t('tasks.onlyOwn'));
      return;
    }
    const overTask = tasks.find((x) => x.id === over.id);
    const status =
      overTask?.status ?? (over.data.current as { status?: TaskStatus } | undefined)?.status;
    if (!status) return;
    // Index among the same project's cards in the target column (the order the API keeps).
    const target = column(tasks, status).filter(
      (x) => x.projectId === task.projectId && x.id !== task.id,
    );
    const overIndex = overTask ? target.findIndex((x) => x.id === overTask.id) : -1;
    const fromIndex = column(tasks, task.status)
      .filter((x) => x.projectId === task.projectId)
      .findIndex((x) => x.id === task.id);
    const index =
      overIndex === -1
        ? target.length
        : status === task.status && fromIndex <= overIndex
          ? overIndex + 1
          : overIndex;
    if (status === task.status && index === fromIndex) return;
    void move({ id: task.id, status, index, board })
      .unwrap()
      .then((moved) => {
        if (status !== task.status) {
          notify.success(
            t('tasks.moved', { key: moved.key, status: t(`tasks.statuses.${status}`) }),
          );
        }
      })
      .catch((e: unknown) => {
        notify.apiError(e);
      });
  };

  const firstProject = projectsQuery.data?.[0]?.id ?? null;
  const quickAddProject = projectId || null;

  return (
    <div className="grid gap-4">
      <PageHeader
        title={t('nav.tasks')}
        description={t('tasks.subtitle')}
        actions={
          <Can permission="tasks:write">
            <Button
              variant="outline"
              onClick={() => {
                setNewProject(true);
              }}
            >
              <FolderPlus aria-hidden /> {t('tasks.newProject')}
            </Button>
            <Button
              disabled={!firstProject}
              onClick={() => {
                setDialog({ projectId: projectId || (firstProject ?? ''), status: 'todo' });
              }}
            >
              <Plus aria-hidden /> {t('tasks.newTask')}
            </Button>
          </Can>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-56">
          <NativeSelect
            aria-label={t('tasks.project')}
            value={projectId}
            onChange={(e) => {
              setProjectId(e.target.value);
            }}
            data-testid="project-filter"
          >
            <option value="">{t('tasks.allProjects')}</option>
            {(projectsQuery.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.openCount})
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="relative w-full sm:w-56">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            className="ps-9"
            placeholder={t('tasks.search')}
            aria-label={t('tasks.search')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
          />
        </div>
        {!mine && (
          <div className="w-full sm:w-44">
            <NativeSelect
              aria-label={t('tasks.assignee')}
              value={assignee}
              onChange={(e) => {
                setAssignee(e.target.value);
              }}
            >
              <option value="">{t('tasks.everyone')}</option>
              <option value="none">{t('tasks.unassigned')}</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        )}
        <div className="w-full sm:w-40">
          <NativeSelect
            aria-label={t('tasks.priority')}
            value={priority}
            onChange={(e) => {
              setPriority(e.target.value as TaskPriority | '');
            }}
          >
            <option value="">{t('tasks.anyPriority')}</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {t(`tasks.priorities.${p}`)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={mine}
            onChange={(e) => {
              setMine(e.target.checked);
            }}
          />
          {t('tasks.onlyMine')}
        </label>
      </div>
      {!projectId && canWrite && (
        <p className="text-xs text-muted-foreground">{t('tasks.pickProjectHint')}</p>
      )}
      {tasksQuery.isError ? (
        <QueryError error={tasksQuery.error} onRetry={() => void tasksQuery.refetch()} />
      ) : tasksQuery.isLoading ? (
        <div className="flex gap-3 overflow-hidden">
          {TASK_STATUSES.map((s) => (
            <Skeleton key={s} className="h-96 w-72 shrink-0" />
          ))}
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => {
            setActive(null);
          }}
        >
          <div
            className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0"
            data-testid="board"
          >
            {TASK_STATUSES.map((status) => (
              <Column
                key={status}
                status={status}
                tasks={column(tasks, status)}
                projects={projects}
                quickAddProject={quickAddProject}
                onOpen={(task) => {
                  setDialog({ taskId: task.id, projectId: task.projectId, status: task.status });
                }}
              />
            ))}
          </div>
          <DragOverlay>
            {active ? (
              <div className="w-72 rounded-lg border bg-card p-3 shadow-xl sm:w-80">
                <TaskCardBody task={active} projectColor={projects.get(active.projectId)?.color} />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}
      <TaskDialog
        target={dialog}
        projects={projectsQuery.data ?? []}
        people={people}
        onClose={() => {
          setDialog(null);
        }}
      />
      <ProjectDialog
        open={newProject}
        people={people}
        onClose={(created) => {
          setNewProject(false);
          if (created) setProjectId(created.id);
        }}
      />
    </div>
  );
}
