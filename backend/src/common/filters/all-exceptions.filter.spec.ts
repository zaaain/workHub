import { BadRequestException, NotFoundException } from '@nestjs/common';
import { z } from 'zod';

import { AppException } from '../errors/app.exception.js';
import { toApiError } from './all-exceptions.filter.js';

describe('toApiError (global error shape)', () => {
  it('passes AppException through', () => {
    expect(toApiError(AppException.validation({ email: 'Required' }))).toEqual({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Some fields are invalid.',
      fields: { email: 'Required' },
    });
  });

  it('maps Nest HttpExceptions', () => {
    expect(toApiError(new NotFoundException('Cannot GET /x'))).toEqual({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Cannot GET /x',
    });
    expect(toApiError(new BadRequestException(['a', 'b']))).toMatchObject({
      status: 400,
      code: 'BAD_REQUEST',
      message: 'a; b',
    });
  });

  it('maps ZodError to 422 with fields', () => {
    const err = z.object({ email: z.email() }).safeParse({ email: 'x' }).error;
    expect(toApiError(err)).toMatchObject({
      status: 422,
      code: 'VALIDATION_ERROR',
      fields: { email: expect.any(String) },
    });
  });

  it('maps Prisma unique and not-found errors', () => {
    const unique = Object.assign(new Error('dup'), {
      name: 'PrismaClientKnownRequestError',
      code: 'P2002',
      meta: { target: ['email'] },
    });
    expect(toApiError(unique)).toEqual({
      status: 409,
      code: 'CONFLICT',
      message: 'This conflicts with existing data.',
      fields: { email: 'Already in use' },
    });
    const missing = Object.assign(new Error('none'), {
      name: 'PrismaClientKnownRequestError',
      code: 'P2025',
    });
    expect(toApiError(missing)).toMatchObject({ status: 404, code: 'NOT_FOUND' });
  });

  it('never leaks internal error details', () => {
    expect(toApiError(new Error('password=hunter2 at db.ts:42'))).toEqual({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong on our side.',
    });
  });
});
