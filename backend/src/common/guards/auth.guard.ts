import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService, TokenExpiredError } from '@nestjs/jwt';

import { type AuthenticatedRequest, type AuthUser, parseAccessClaims } from '../auth/auth-user.js';
import { RequestContext } from '../context/request-context.js';
import { IS_PUBLIC_KEY } from '../decorators/index.js';
import { AppException } from '../errors/app.exception.js';

export function isPublic(reflector: Reflector, context: ExecutionContext): boolean {
  return (
    reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]) === true
  );
}

/** 1/4 of the guard chain: verifies the 15-minute access JWT from `Authorization: Bearer …`. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http' || isPublic(this.reflector, context)) return true;
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = req.headers.authorization;
    const token =
      typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) throw AppException.unauthorized();

    let payload: unknown;
    try {
      payload = await this.jwt.verifyAsync<object>(token);
    } catch (e) {
      if (e instanceof TokenExpiredError) {
        throw AppException.unauthorized('Your session expired.', 'TOKEN_EXPIRED');
      }
      throw AppException.unauthorized('Invalid access token.', 'TOKEN_INVALID');
    }
    const claims = parseAccessClaims(payload);
    if (!claims) throw AppException.unauthorized('Invalid access token.', 'TOKEN_INVALID');

    const user: AuthUser = {
      id: claims.sub,
      role: claims.role,
      tenantId: claims.tid,
      permissions: claims.perms,
    };
    req.user = user;
    RequestContext.set({ userId: user.id, role: user.role });
    return true;
  }
}
