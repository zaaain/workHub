import { z } from 'zod';

import { nameField, phoneField } from './common';

const days = z
  .number('validation.number')
  .int('validation.wholeNumber')
  .min(0, 'validation.min0')
  .max(60, 'validation.tooLarge');

export const companyProfileSchema = z.object({
  name: nameField,
  slogan: z.string().trim().max(120, 'validation.tooLong'),
  ntn: z.string().trim().max(30, 'validation.tooLong'),
  taxNumber: z.string().trim().max(40, 'validation.tooLong'),
  address: z.string().trim().max(200, 'validation.tooLong'),
  phone: phoneField,
  email: z.union([z.literal(''), z.email('auth.errors.emailInvalid')]),
  website: z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'validation.url' })]),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'validation.colorFormat'),
});
export type CompanyProfileValues = z.infer<typeof companyProfileSchema>;

export const policiesSchema = z.object({
  workStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'validation.time'),
  graceMinutes: z
    .number('validation.number')
    .int('validation.wholeNumber')
    .min(0, 'validation.min0')
    .max(120, 'validation.tooLarge'),
  leavePolicy: z.object({ annual: days, sick: days, casual: days }),
  latesPerDeduction: z
    .number('validation.number')
    .int('validation.wholeNumber')
    .min(0, 'validation.min0')
    .max(31, 'validation.tooLarge'),
});
export type PoliciesValues = z.infer<typeof policiesSchema>;
