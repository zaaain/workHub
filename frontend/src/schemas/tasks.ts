import { z } from 'zod';

import { TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES } from '@/types/contracts';

export const taskSchema = z.object({
  title: z.string().trim().min(3, 'validation.titleMin').max(200, 'validation.tooLong'),
  description: z.string().trim().max(5000, 'validation.tooLong'),
  type: z.enum(TASK_TYPES),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  /** '' = unassigned. */
  assigneeId: z.string(),
  /** '' = no due date. */
  dueDate: z.union([
    z.literal(''),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'validation.dateRequired'),
  ]),
  /** Comma-separated. */
  labels: z
    .string()
    .max(250, 'validation.tooLong')
    .refine((v) => splitLabels(v).every((l) => l.length <= 24), 'validation.tooLong'),
  /** NaN (empty input) = no estimate. */
  points: z.union([
    z.nan(),
    z
      .number()
      .int('validation.wholeNumber')
      .min(0, 'validation.min0')
      .max(100, 'validation.tooLarge'),
  ]),
});
export type TaskValues = z.infer<typeof taskSchema>;

export function splitLabels(v: string): string[] {
  return [
    ...new Set(
      v
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean),
    ),
  ].slice(0, 10);
}

export const projectSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[A-Z]{2,6}$/, 'validation.projectKey'),
  name: z.string().trim().min(2, 'validation.nameMin').max(80, 'validation.tooLong'),
  description: z.string().trim().max(500, 'validation.tooLong'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'validation.colorFormat'),
  memberIds: z.array(z.string()),
});
export type ProjectValues = z.infer<typeof projectSchema>;

export const commentSchema = z.object({
  body: z.string().trim().min(1, 'validation.required').max(2000, 'validation.tooLong'),
});
export type CommentValues = z.infer<typeof commentSchema>;

export const quickTaskSchema = z.object({
  title: z.string().trim().min(3, 'validation.titleMin').max(200, 'validation.tooLong'),
});
export type QuickTaskValues = z.infer<typeof quickTaskSchema>;
