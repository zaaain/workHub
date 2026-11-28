import { Module } from '@nestjs/common';

/**
 * Accounting: ledgers, journals, reports.
 * Empty shell (Phase 0). See CLAUDE.md for the roadmap.
 * Controllers here must be decorated with `@RequireModule('accounting')` and `@RequirePermissions(...)`.
 */
@Module({})
export class AccountingModule {}
