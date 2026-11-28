import { z } from 'zod';

import { strongPassword } from './auth';
import { nameField, phoneField } from './common';

export const profileSchema = z.object({
  name: nameField,
  phone: phoneField,
});
export type ProfileValues = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'auth.errors.passwordRequired'),
    newPassword: strongPassword,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ['confirmPassword'],
    error: 'auth.errors.passwordMismatch',
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ['newPassword'],
    error: 'validation.passwordReused',
  });
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
