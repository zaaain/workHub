import { z } from 'zod';

/** Shared field rules. Messages are i18n keys; translate at render time. */

export const nameField = z
  .string()
  .trim()
  .min(2, 'validation.nameMin')
  .max(80, 'validation.nameMax');

/** Optional phone: empty, or digits with spaces/dashes and an optional leading +. */
export const phoneField = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\+?[\d\s-]{7,20}$/.test(v), 'validation.phoneInvalid');

/** Drop empty optional strings before sending to the API. */
export function optional(value: string): string | undefined {
  return value.trim() === '' ? undefined : value.trim();
}
