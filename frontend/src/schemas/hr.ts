import { z } from 'zod';

import { DEPARTMENTS, DOCUMENT_CATEGORIES, LEAVE_TYPES } from '@/types/contracts';

const money = z
  .number('validation.number')
  .min(0, 'validation.min0')
  .max(100_000_000, 'validation.tooLarge');

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'validation.dateRequired');

export const employeeSchema = z.object({
  designation: z.string().trim().min(2, 'validation.nameMin').max(80, 'validation.tooLong'),
  department: z.enum(DEPARTMENTS),
  joiningDate: isoDate,
  cnic: z.union([z.literal(''), z.string().regex(/^\d{5}-\d{7}-\d$/, 'validation.cnic')]),
  address: z.string().trim().max(200, 'validation.tooLong'),
  emergencyContact: z.string().trim().max(60, 'validation.tooLong'),
  bankAccount: z.string().trim().max(34, 'validation.tooLong'),
  basicSalary: money,
  allowances: z.object({ house: money, transport: money, medical: money }),
  taxPercent: z
    .number('validation.number')
    .min(0, 'validation.min0')
    .max(50, 'validation.tooLarge'),
});
export type EmployeeValues = z.infer<typeof employeeSchema>;

export const leaveRequestSchema = z
  .object({
    type: z.enum(LEAVE_TYPES),
    from: isoDate,
    to: isoDate,
    reason: z.string().trim().min(3, 'validation.reasonMin').max(500, 'validation.tooLong'),
  })
  .refine((v) => v.from <= v.to, { path: ['to'], error: 'validation.endBeforeStart' });
export type LeaveRequestValues = z.infer<typeof leaveRequestSchema>;

export const documentSchema = z.object({ category: z.enum(DOCUMENT_CATEGORIES) });
export type DocumentValues = z.infer<typeof documentSchema>;
