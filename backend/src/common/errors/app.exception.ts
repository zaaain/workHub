import { HttpException } from '@nestjs/common';

import type { ApiErrorDto } from '../contracts/index.js';

/**
 * Throw this for every expected error. The global filter turns it into the contract error shape
 * `{ status, code, message, fields? }`.
 */
export class AppException extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message, status);
  }

  toDto(): ApiErrorDto {
    return {
      status: this.getStatus(),
      code: this.code,
      message: this.message,
      ...(this.fields ? { fields: this.fields } : {}),
    };
  }

  static unauthorized(message = 'You need to sign in.', code = 'UNAUTHORIZED') {
    return new AppException(401, code, message);
  }

  static forbidden(message = 'You do not have permission to do that.', code = 'FORBIDDEN') {
    return new AppException(403, code, message);
  }

  static notFound(message = 'Not found.', code = 'NOT_FOUND') {
    return new AppException(404, code, message);
  }

  static validation(fields: Record<string, string>, message = 'Some fields are invalid.') {
    return new AppException(422, 'VALIDATION_ERROR', message, fields);
  }
}
