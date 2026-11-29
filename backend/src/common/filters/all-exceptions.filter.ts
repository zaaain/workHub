import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';

import { RequestContext } from '../context/request-context.js';
import type { ApiErrorDto } from '../contracts/index.js';
import { AppException } from '../errors/app.exception.js';

const STATUS_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  405: 'METHOD_NOT_ALLOWED',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  422: 'VALIDATION_ERROR',
  429: 'RATE_LIMITED',
};

interface PrismaKnownError {
  name: string;
  code: string;
  meta?: { target?: unknown; modelName?: string };
}

function isPrismaKnownError(e: unknown): e is PrismaKnownError {
  return (
    typeof e === 'object' &&
    e !== null &&
    (e as { name?: unknown }).name === 'PrismaClientKnownRequestError' &&
    typeof (e as { code?: unknown }).code === 'string'
  );
}

/** Convert any thrown value into the contract error shape. Pure: easy to unit test. */
export function toApiError(exception: unknown): ApiErrorDto {
  if (exception instanceof AppException) return exception.toDto();

  if (exception instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of exception.issues) fields[issue.path.join('.') || 'body'] ??= issue.message;
    return { status: 422, code: 'VALIDATION_ERROR', message: 'Some fields are invalid.', fields };
  }

  if (isPrismaKnownError(exception)) {
    if (exception.code === 'P2002') {
      const target = exception.meta?.target;
      const fields = Array.isArray(target)
        ? Object.fromEntries(target.map((f) => [String(f), 'Already in use']))
        : undefined;
      return {
        status: 409,
        code: 'CONFLICT',
        message: 'This conflicts with existing data.',
        ...(fields ? { fields } : {}),
      };
    }
    if (exception.code === 'P2025')
      return { status: 404, code: 'NOT_FOUND', message: 'Not found.' };
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const body = exception.getResponse();
    let message = exception.message;
    if (typeof body === 'object' && 'message' in body) {
      const m = body.message;
      message = Array.isArray(m) ? m.join('; ') : String(m);
    }
    return {
      status,
      code: STATUS_CODES[status] ?? (status >= 500 ? 'SERVER_ERROR' : 'HTTP_ERROR'),
      message,
    };
  }

  return { status: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.' };
}

/** Global HTTP exception filter: every error response is `{ status, code, message, fields? }`. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') throw exception;
    const res = host.switchToHttp().getResponse<Response>();
    const dto = toApiError(exception);
    if (dto.status >= 500) {
      this.logger.error(
        { requestId: RequestContext.get()?.requestId, err: exception },
        exception instanceof Error ? exception.stack : undefined,
      );
    }
    res.status(dto.status).json(dto);
  }
}
