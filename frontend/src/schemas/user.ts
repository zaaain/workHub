import { z } from 'zod';

import { COMPANY_ROLES, USER_STATUSES, type Role } from '@/types/contracts';

import { emailField, strongPassword } from './auth';
import { nameField, phoneField } from './common';

/** Roles a company admin can give: the company roles and EMPLOYEE (never platform roles). */
export const ASSIGNABLE_ROLES = [...COMPANY_ROLES, 'EMPLOYEE'] as const satisfies readonly Role[];

const roleField = z.enum(ASSIGNABLE_ROLES, 'validation.roleRequired');

export const createUserSchema = z.object({
  name: nameField,
  email: emailField,
  phone: phoneField,
  role: roleField,
  password: strongPassword,
});
export type CreateUserValues = z.infer<typeof createUserSchema>;

export const editUserSchema = z.object({
  name: nameField,
  phone: phoneField,
  role: roleField,
  status: z.enum(USER_STATUSES),
});
export type EditUserValues = z.infer<typeof editUserSchema>;
