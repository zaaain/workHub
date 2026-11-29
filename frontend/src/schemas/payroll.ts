import { z } from 'zod';

import { monthOf } from '@/utils/date';

export const payrollRunSchema = z.object({
  period: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'validation.month')
    .refine((p) => p <= monthOf(), 'validation.futureMonth'),
});
export type PayrollRunValues = z.infer<typeof payrollRunSchema>;
