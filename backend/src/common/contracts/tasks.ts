/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

/** Board columns, left to right (the workflow). */
export const TASK_STATUSES = ['backlog', 'todo', 'in_progress', 'review', 'done'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_TYPES = ['task', 'bug', 'story'] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export interface ProjectDto {
  id: string;
  /** 2–6 uppercase letters, prefixes task keys (`WEB-12`). Unique per company. */
  key: string;
  name: string;
  description: string;
  color: string;
  memberIds: string[];
  taskCount: number;
  openCount: number;
  /** ISO date-time. */
  createdAt: string;
}

export interface CreateProjectRequestDto {
  key: string;
  name: string;
  description?: string;
  color: string;
  memberIds: string[];
}

export type UpdateProjectRequestDto = Partial<Omit<CreateProjectRequestDto, 'key'>>;

export interface TaskDto {
  id: string;
  /** `<PROJECT KEY>-<n>`. */
  key: string;
  projectId: string;
  title: string;
  description: string;
  type: TaskType;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  assigneeName: string | null;
  reporterId: string;
  reporterName: string;
  /** ISO date (YYYY-MM-DD). */
  dueDate: string | null;
  labels: string[];
  /** Story points. */
  points: number | null;
  /** Position inside its column (ascending). */
  order: number;
  commentCount: number;
  /** ISO date-times. */
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface TaskCommentDto {
  id: string;
  taskId: string;
  authorId: string;
  authorName: string;
  body: string;
  /** ISO date-time. */
  createdAt: string;
}

export interface TaskDetailDto extends TaskDto {
  comments: TaskCommentDto[];
}

export interface CreateTaskRequestDto {
  projectId: string;
  title: string;
  description?: string;
  type: TaskType;
  status?: TaskStatus;
  priority: TaskPriority;
  assigneeId?: string | null;
  dueDate?: string | null;
  labels?: string[];
  points?: number | null;
}

export type UpdateTaskRequestDto = Partial<Omit<CreateTaskRequestDto, 'projectId'>>;

/** Drag and drop: put the task in `status` at `index` (0-based) of that column. */
export interface MoveTaskRequestDto {
  status: TaskStatus;
  index: number;
}

export interface CreateCommentRequestDto {
  body: string;
}
