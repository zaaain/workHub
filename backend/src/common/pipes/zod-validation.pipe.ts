import { type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

import { AppException } from '../errors/app.exception.js';

/**
 * Validate and parse a body/query/param with a Zod schema:
 * `@Body(new ZodValidationPipe(createUserSchema)) body: CreateUserInput`.
 * Failure -> 422 `{ code: 'VALIDATION_ERROR', fields: { 'path.to.field': 'message' } }`.
 */
export class ZodValidationPipe<S extends z.ZodType> implements PipeTransform<unknown, z.infer<S>> {
  constructor(private readonly schema: S) {}

  transform(value: unknown): z.infer<S> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues)
      fields[issue.path.join('.') || 'body'] ??= issue.message;
    throw AppException.validation(fields);
  }
}
