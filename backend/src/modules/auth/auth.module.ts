import { Module } from '@nestjs/common';

/**
 * Login, refresh (httpOnly cookie), me, logout, password reset. Issues 15m access JWTs (JWT_ACCESS_SECRET) and 7d refresh tokens (JWT_REFRESH_SECRET). Contract: POST /auth/login, POST /auth/refresh, GET /auth/me, POST /auth/logout.
 * Empty shell (Phase 0). See CLAUDE.md for the roadmap.
 */
@Module({})
export class AuthModule {}
