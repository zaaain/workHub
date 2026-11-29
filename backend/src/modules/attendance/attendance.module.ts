import { Module } from '@nestjs/common';

/**
 * Attendance: check-in/out, shifts, timesheets. Needs team.
 * Empty shell (Phase 0). See CLAUDE.md for the roadmap.
 * Controllers here must be decorated with `@RequireModule('attendance')` and `@RequirePermissions(...)`.
 */
@Module({})
export class AttendanceModule {}
