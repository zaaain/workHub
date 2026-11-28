import { Module } from '@nestjs/common';

/**
 * Communication Hub: channels, messages (real-time via the Socket.IO gateway). Needs team.
 * Empty shell (Phase 0). See CLAUDE.md for the roadmap.
 * Controllers here must be decorated with `@RequireModule('comms')` and `@RequirePermissions(...)`.
 */
@Module({})
export class CommsModule {}
