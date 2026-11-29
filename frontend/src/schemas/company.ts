import { z } from 'zod';

import {
  BILLING_PLANS,
  invalidModuleSelection,
  SELLABLE_MODULE_KEYS,
  type ModuleKey,
} from '@/types/contracts';

import { emailField, strongPassword } from './auth';
import { nameField } from './common';

/** Checkbox group of sellable modules, checked against the dependency rules. */
export const moduleSelection = z.array(z.enum(SELLABLE_MODULE_KEYS)).superRefine((modules, ctx) => {
  if (invalidModuleSelection(['core', ...modules] as ModuleKey[]).length > 0) {
    ctx.addIssue({ code: 'custom', message: 'validation.moduleDependencies' });
  }
});

export const registerCompanySchema = z.object({
  name: nameField,
  slug: z
    .string()
    .trim()
    .min(2, 'validation.slugMin')
    .max(30, 'validation.slugMax')
    .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, 'validation.slugFormat'),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'validation.colorFormat'),
  status: z.enum(['trial', 'active']),
  plan: z.enum(BILLING_PLANS),
  enabledModules: moduleSelection,
  admin: z.object({
    name: nameField,
    email: emailField,
    password: strongPassword,
  }),
});
export type RegisterCompanyValues = z.infer<typeof registerCompanySchema>;

export const companyModulesSchema = z.object({
  plan: z.enum(BILLING_PLANS),
  enabledModules: moduleSelection,
});
export type CompanyModulesValues = z.infer<typeof companyModulesSchema>;

/** `Acme Call Centre` → `acme-call-centre`. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
}
