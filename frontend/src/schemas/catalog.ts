import { z } from 'zod';

import { BILLING_PLANS, CATALOG_STATUSES } from '@/types/contracts';

const price = z
  .number('validation.number')
  .int('validation.wholeNumber')
  .min(0, 'validation.min0')
  .max(10_000_000, 'validation.tooLarge');

export const catalogModuleSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[a-z][a-z0-9-]{1,23}$/, 'validation.moduleKey'),
  name: z.string().trim().min(2, 'validation.nameMin').max(60, 'validation.tooLong'),
  description: z.string().trim().max(300, 'validation.tooLong'),
  price,
  dependencies: z.array(z.string()),
});
export type CatalogModuleValues = z.infer<typeof catalogModuleSchema>;

export const editCatalogModuleSchema = catalogModuleSchema
  .omit({ key: true })
  .extend({ status: z.enum(CATALOG_STATUSES) });
export type EditCatalogModuleValues = z.infer<typeof editCatalogModuleSchema>;

export const suiteSchema = z.object({
  name: z.string().trim().min(2, 'validation.nameMin').max(60, 'validation.tooLong'),
  price,
});
export type SuiteValues = z.infer<typeof suiteSchema>;

export const moduleRequestSchema = z.object({
  plan: z.enum(BILLING_PLANS),
  modules: z.array(z.string()),
  note: z.string().trim().max(500, 'validation.tooLong'),
});
export type ModuleRequestValues = z.infer<typeof moduleRequestSchema>;

export const decisionSchema = z.object({
  note: z.string().trim().max(500, 'validation.tooLong'),
});
export type DecisionValues = z.infer<typeof decisionSchema>;
