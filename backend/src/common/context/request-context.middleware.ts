import { randomUUID } from 'node:crypto';

import type { NextFunction, Request, Response } from 'express';

import { RequestContext } from './request-context.js';

export const REQUEST_ID_HEADER = 'x-request-id';
const SAFE_ID = /^[A-Za-z0-9._-]{8,128}$/;

/** Starts the AsyncLocalStorage context for each HTTP request and echoes a request id header. */
export function requestContextMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header(REQUEST_ID_HEADER);
  const requestId = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader(REQUEST_ID_HEADER, requestId);
  RequestContext.run(
    {
      requestId,
      tenantId: null,
      userId: null,
      role: null,
      ip: req.ip,
      userAgent: req.header('user-agent'),
    },
    next,
  );
}
