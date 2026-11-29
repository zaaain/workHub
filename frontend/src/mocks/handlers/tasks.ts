import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import {
  companyUser,
  db,
  newId,
  save,
  userName,
  type MockProject,
  type MockTask,
  type MockUser,
} from '@/mocks/db';
import { ROLE_PERMISSIONS } from '@/mocks/db/permissions';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
  type ApiResponse,
  type ProjectDto,
  type TaskDto,
  type TaskStatus,
} from '@/types/contracts';

import { apiUrl, errorResponse, guard, readBody, withMock } from './utils';

const access = { company: true, module: 'tasks' } as const;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour');

const projectSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[A-Z]{2,6}$/, 'Use 2–6 capital letters'),
  name: z.string().trim().min(2, 'Name is too short').max(80),
  description: z.string().trim().max(500).optional(),
  color,
  memberIds: z.array(z.string()).max(200),
});

const projectUpdateSchema = projectSchema.omit({ key: true }).partial();

const taskFields = {
  title: z.string().trim().min(3, 'Title is too short').max(200),
  description: z.string().trim().max(5000).optional(),
  type: z.enum(TASK_TYPES),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES),
  assigneeId: z.string().nullable().optional(),
  dueDate: isoDate.nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
  points: z.number().int().min(0).max(100).nullable().optional(),
};

const createSchema = z.object({ projectId: z.string(), ...taskFields });
const updateSchema = z.object(taskFields).partial();
const moveSchema = z.object({ status: z.enum(TASK_STATUSES), index: z.number().int().min(0) });
const commentSchema = z.object({ body: z.string().trim().min(1, 'Write a comment').max(2000) });

const canWrite = (user: MockUser) => ROLE_PERMISSIONS[user.role].includes('tasks:write');

/** Projects the user can see: all of them with tasks:write, else the ones they are a member of. */
function visibleProjects(user: MockUser, companyId: string): MockProject[] {
  return db().projects.filter(
    (p) => p.companyId === companyId && (canWrite(user) || p.memberIds.includes(user.id)),
  );
}

function toProjectDto(p: MockProject): ProjectDto {
  const tasks = db().tasks.filter((t) => t.projectId === p.id);
  const { companyId: _c, nextNumber: _n, ...rest } = p;
  return {
    ...rest,
    taskCount: tasks.length,
    openCount: tasks.filter((t) => t.status !== 'done').length,
  };
}

export function toTaskDto(t: MockTask): TaskDto {
  const { companyId: _c, ...rest } = t;
  return {
    ...rest,
    assigneeName: t.assigneeId ? userName(t.assigneeId) : null,
    reporterName: userName(t.reporterId),
    commentCount: db().comments.filter((c) => c.taskId === t.id).length,
  };
}

/** Put a task at `index` of a column and renumber that column (and the one it left). */
function placeTask(task: MockTask, status: TaskStatus, index: number) {
  const column = (s: TaskStatus) =>
    db()
      .tasks.filter((t) => t.projectId === task.projectId && t.status === s && t.id !== task.id)
      .sort((a, b) => a.order - b.order);
  const from = column(task.status);
  from.forEach((t, i) => (t.order = i));
  setStatus(task, status);
  const to = column(status);
  to.splice(Math.min(index, to.length), 0, task);
  to.forEach((t, i) => (t.order = i));
}

function setStatus(task: MockTask, status: TaskStatus) {
  if (task.status !== status) {
    task.completedAt = status === 'done' ? new Date().toISOString() : null;
  }
  task.status = status;
  task.updatedAt = new Date().toISOString();
}

/** Find a task the caller can see. */
function findTask(user: MockUser, companyId: string, id: string): MockTask | undefined {
  const projects = new Set(visibleProjects(user, companyId).map((p) => p.id));
  return db().tasks.find(
    (t) =>
      t.id === id &&
      t.companyId === companyId &&
      (projects.has(t.projectId) || t.assigneeId === user.id),
  );
}

function checkAssignee(companyId: string, assigneeId: string | null | undefined) {
  if (!assigneeId) return null;
  return companyUser(companyId, assigneeId)
    ? null
    : errorResponse(422, 'VALIDATION_ERROR', 'Unknown assignee.', {
        assigneeId: 'Unknown assignee.',
      });
}

export const taskHandlers = [
  /* ------------------------------------------------------------------ projects */

  http.get(
    apiUrl('/projects'),
    withMock(({ request }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'tasks:read' });
      if (error) return error;
      const rows = visibleProjects(user, company.id)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(toProjectDto);
      return HttpResponse.json(rows satisfies ApiResponse<'GET /projects'>);
    }),
  ),

  http.post(
    apiUrl('/projects'),
    withMock(async ({ request }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'tasks:write' });
      if (error) return error;
      const body = await readBody(request, projectSchema);
      if (body.error) return body.error;
      if (db().projects.some((p) => p.companyId === company.id && p.key === body.data.key)) {
        return errorResponse(409, 'KEY_TAKEN', 'Another project uses this key.', {
          key: 'Another project uses this key.',
        });
      }
      const members = new Set([
        user.id,
        ...body.data.memberIds.filter((id) => companyUser(company.id, id)),
      ]);
      const project: MockProject = {
        id: newId('prj'),
        companyId: company.id,
        key: body.data.key,
        name: body.data.name,
        description: body.data.description ?? '',
        color: body.data.color.toLowerCase(),
        memberIds: [...members],
        nextNumber: 1,
        createdAt: new Date().toISOString(),
      };
      db().projects.push(project);
      save();
      return HttpResponse.json(toProjectDto(project) satisfies ApiResponse<'POST /projects'>, {
        status: 201,
      });
    }),
  ),

  http.patch(
    apiUrl('/projects/:id'),
    withMock(async ({ request, params }) => {
      const { company, error } = guard(request, { ...access, permission: 'tasks:write' });
      if (error) return error;
      const body = await readBody(request, projectUpdateSchema);
      if (body.error) return body.error;
      const project = db().projects.find(
        (p) => p.id === String(params.id) && p.companyId === company.id,
      );
      if (!project) return errorResponse(404, 'NOT_FOUND', 'Project not found.');
      const { memberIds, ...rest } = body.data;
      Object.assign(project, rest);
      if (memberIds) project.memberIds = memberIds.filter((id) => companyUser(company.id, id));
      save();
      return HttpResponse.json(toProjectDto(project) satisfies ApiResponse<'PATCH /projects/:id'>);
    }),
  ),

  /* ------------------------------------------------------------------ tasks */

  http.get(
    apiUrl('/tasks'),
    withMock(({ request }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'tasks:read' });
      if (error) return error;
      const url = new URL(request.url);
      const projectId = url.searchParams.get('projectId');
      const mine = url.searchParams.get('assignee') === 'me';
      const projects = new Set(visibleProjects(user, company.id).map((p) => p.id));
      const rows = db()
        .tasks.filter(
          (t) =>
            t.companyId === company.id &&
            (projects.has(t.projectId) || t.assigneeId === user.id) &&
            (!projectId || t.projectId === projectId) &&
            (!mine || t.assigneeId === user.id),
        )
        .sort((a, b) => a.order - b.order)
        .map(toTaskDto);
      return HttpResponse.json(rows satisfies ApiResponse<'GET /tasks'>);
    }),
  ),

  http.post(
    apiUrl('/tasks'),
    withMock(async ({ request }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'tasks:write' });
      if (error) return error;
      const body = await readBody(request, createSchema);
      if (body.error) return body.error;
      const project = db().projects.find(
        (p) => p.id === body.data.projectId && p.companyId === company.id,
      );
      if (!project) {
        return errorResponse(422, 'VALIDATION_ERROR', 'Unknown project.', {
          projectId: 'Unknown project.',
        });
      }
      const bad = checkAssignee(company.id, body.data.assigneeId);
      if (bad) return bad;
      const status = body.data.status ?? 'todo';
      const now = new Date().toISOString();
      const task: MockTask = {
        id: newId('tsk'),
        companyId: company.id,
        projectId: project.id,
        key: `${project.key}-${project.nextNumber}`,
        title: body.data.title,
        description: body.data.description ?? '',
        type: body.data.type,
        status,
        priority: body.data.priority,
        assigneeId: body.data.assigneeId ?? null,
        reporterId: user.id,
        dueDate: body.data.dueDate ?? null,
        labels: body.data.labels ?? [],
        points: body.data.points ?? null,
        order: db().tasks.filter((t) => t.projectId === project.id && t.status === status).length,
        createdAt: now,
        updatedAt: now,
        completedAt: status === 'done' ? now : null,
      };
      project.nextNumber += 1;
      if (task.assigneeId && !project.memberIds.includes(task.assigneeId)) {
        project.memberIds.push(task.assigneeId);
      }
      db().tasks.push(task);
      save();
      return HttpResponse.json(toTaskDto(task) satisfies ApiResponse<'POST /tasks'>, {
        status: 201,
      });
    }),
  ),

  http.get(
    apiUrl('/tasks/:id'),
    withMock(({ request, params }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'tasks:read' });
      if (error) return error;
      const task = findTask(user, company.id, String(params.id));
      if (!task) return errorResponse(404, 'NOT_FOUND', 'Task not found.');
      const comments = db()
        .comments.filter((c) => c.taskId === task.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((c) => ({ ...c, authorName: userName(c.authorId) }));
      return HttpResponse.json({
        ...toTaskDto(task),
        comments,
      } satisfies ApiResponse<'GET /tasks/:id'>);
    }),
  ),

  http.patch(
    apiUrl('/tasks/:id'),
    withMock(async ({ request, params }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'tasks:read' });
      if (error) return error;
      const body = await readBody(request, updateSchema);
      if (body.error) return body.error;
      const task = findTask(user, company.id, String(params.id));
      if (!task) return errorResponse(404, 'NOT_FOUND', 'Task not found.');
      if (!canWrite(user)) {
        const onlyStatus = Object.keys(body.data).every((k) => k === 'status');
        if (task.assigneeId !== user.id || !onlyStatus) {
          return errorResponse(403, 'PERMISSION_DENIED', 'You can only move your own tasks.');
        }
      }
      const bad = checkAssignee(company.id, body.data.assigneeId);
      if (bad) return bad;
      const { status, ...rest } = body.data;
      Object.assign(task, rest);
      if (status && status !== task.status) {
        placeTask(task, status, Number.MAX_SAFE_INTEGER);
      }
      task.updatedAt = new Date().toISOString();
      save();
      return HttpResponse.json(toTaskDto(task) satisfies ApiResponse<'PATCH /tasks/:id'>);
    }),
  ),

  http.post(
    apiUrl('/tasks/:id/move'),
    withMock(async ({ request, params }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'tasks:read' });
      if (error) return error;
      const body = await readBody(request, moveSchema);
      if (body.error) return body.error;
      const task = findTask(user, company.id, String(params.id));
      if (!task) return errorResponse(404, 'NOT_FOUND', 'Task not found.');
      if (!canWrite(user) && task.assigneeId !== user.id) {
        return errorResponse(403, 'PERMISSION_DENIED', 'You can only move your own tasks.');
      }
      placeTask(task, body.data.status, body.data.index);
      save();
      return HttpResponse.json(toTaskDto(task) satisfies ApiResponse<'POST /tasks/:id/move'>);
    }),
  ),

  http.delete(
    apiUrl('/tasks/:id'),
    withMock(({ request, params }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'tasks:write' });
      if (error) return error;
      const task = findTask(user, company.id, String(params.id));
      if (!task) return errorResponse(404, 'NOT_FOUND', 'Task not found.');
      const state = db();
      state.tasks = state.tasks.filter((t) => t.id !== task.id);
      state.comments = state.comments.filter((c) => c.taskId !== task.id);
      state.tasks
        .filter((t) => t.projectId === task.projectId && t.status === task.status)
        .sort((a, b) => a.order - b.order)
        .forEach((t, i) => (t.order = i));
      save();
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  http.post(
    apiUrl('/tasks/:id/comments'),
    withMock(async ({ request, params }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'tasks:read' });
      if (error) return error;
      const body = await readBody(request, commentSchema);
      if (body.error) return body.error;
      const task = findTask(user, company.id, String(params.id));
      if (!task) return errorResponse(404, 'NOT_FOUND', 'Task not found.');
      const comment = {
        id: newId('cmt'),
        taskId: task.id,
        authorId: user.id,
        body: body.data.body,
        createdAt: new Date().toISOString(),
      };
      db().comments.push(comment);
      save();
      return HttpResponse.json(
        { ...comment, authorName: user.name } satisfies ApiResponse<'POST /tasks/:id/comments'>,
        { status: 201 },
      );
    }),
  ),
];
