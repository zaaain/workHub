import { z } from 'zod';

/** Messages are i18n keys; translate at render time. */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'auth.errors.emailRequired')
    .pipe(z.email('auth.errors.emailInvalid')),
  password: z.string().min(1, 'auth.errors.passwordRequired'),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'auth.errors.emailRequired')
    .pipe(z.email('auth.errors.emailInvalid')),
});
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

/** Password policy for every "set a password" form. */
export const strongPassword = z
  .string()
  .min(8, 'auth.errors.passwordMin')
  .regex(/[a-z]/, 'auth.errors.passwordStrength')
  .regex(/[A-Z]/, 'auth.errors.passwordStrength')
  .regex(/\d/, 'auth.errors.passwordStrength')
  .regex(/[^A-Za-z0-9]/, 'auth.errors.passwordStrength');

/** Required, trimmed, valid email. */
export const emailField = z
  .string()
  .trim()
  .min(1, 'auth.errors.emailRequired')
  .pipe(z.email('auth.errors.emailInvalid'));

export const resetPasswordSchema = z
  .object({
    password: strongPassword,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    error: 'auth.errors.passwordMismatch',
  });
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
