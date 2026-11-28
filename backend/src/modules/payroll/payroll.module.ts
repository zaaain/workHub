import { Module } from '@nestjs/common';

/**
 * Payroll: salary structures, payroll runs (payroll:run), payslips. Needs team + attendance.
 * Empty shell (Phase 0). See CLAUDE.md for the roadmap.
 * Controllers here must be decorated with `@RequireModule('payroll')` and `@RequirePermissions(...)`.
 */
@Module({})
export class PayrollModule {}
