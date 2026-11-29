/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

import type { Department } from './hr.js';

/** draft → finalized (payslips locked) → paid (salaries transferred). */
export const PAYROLL_STATUSES = ['draft', 'finalized', 'paid'] as const;
export type PayrollStatus = (typeof PAYROLL_STATUSES)[number];

export interface PayLineDto {
  /** Stable code, e.g. `basic`, `house`, `absent`, `tax`. Labels are translated by the client. */
  code: string;
  amount: number;
}

export interface PayslipDto {
  id: string;
  runId: string;
  /** `YYYY-MM`. */
  period: string;
  status: PayrollStatus;
  userId: string;
  employeeName: string;
  employeeCode: string;
  designation: string;
  department: Department;
  bankAccount: string;
  workingDays: number;
  presentDays: number;
  leaveDays: number;
  unpaidDays: number;
  lateCount: number;
  earnings: PayLineDto[];
  deductions: PayLineDto[];
  gross: number;
  totalDeductions: number;
  net: number;
}

export interface PayrollRunDto {
  id: string;
  period: string;
  status: PayrollStatus;
  employees: number;
  gross: number;
  deductions: number;
  net: number;
  /** ISO date-times. */
  createdAt: string;
  finalizedAt: string | null;
  paidAt: string | null;
}

export interface PayrollRunDetailDto extends PayrollRunDto {
  payslips: PayslipDto[];
}

export interface CreatePayrollRunRequestDto {
  /** `YYYY-MM`, not in the future. */
  period: string;
}
