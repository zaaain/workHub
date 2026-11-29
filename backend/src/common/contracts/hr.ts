/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

import type { Role } from './roles.js';

// ---------------------------------------------------------------- employee records (HR)

export const DEPARTMENTS = [
  'operations',
  'sales',
  'support',
  'hr',
  'finance',
  'it',
  'management',
] as const;
export type Department = (typeof DEPARTMENTS)[number];

/** An employee's HR record (`GET /hr/employees`). One per company user. */
export interface EmployeeDto {
  userId: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  status: 'active' | 'inactive';
  /** e.g. `ACM-0007`. */
  employeeCode: string;
  designation: string;
  department: Department;
  /** ISO date (YYYY-MM-DD). */
  joiningDate: string;
  /** National identity card number, `12345-1234567-1`. */
  cnic: string;
  address: string;
  emergencyContact: string;
  bankAccount: string;
  /** Monthly basic salary, PKR. */
  basicSalary: number;
  /** Fixed monthly allowances, PKR. */
  allowances: { house: number; transport: number; medical: number };
  /** Income tax withheld, % of gross. */
  taxPercent: number;
}

export type UpdateEmployeeRequestDto = Partial<
  Omit<EmployeeDto, 'userId' | 'name' | 'email' | 'phone' | 'role' | 'status' | 'employeeCode'>
>;

// ---------------------------------------------------------------- leave

export const LEAVE_TYPES = ['annual', 'sick', 'casual', 'unpaid'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export interface LeaveRequestDto {
  id: string;
  userId: string;
  userName: string;
  type: LeaveType;
  /** ISO dates (YYYY-MM-DD), inclusive. */
  from: string;
  to: string;
  /** Working days (Mon–Fri) in the range. */
  days: number;
  reason: string;
  status: LeaveStatus;
  decidedBy: string | null;
  decisionNote: string | null;
  /** ISO date-time. */
  createdAt: string;
}

export interface CreateLeaveRequestDto {
  type: LeaveType;
  from: string;
  to: string;
  reason: string;
}

export interface DecideLeaveRequestDto {
  decision: 'approve' | 'reject';
  note?: string;
}

export interface LeaveBalanceDto {
  type: LeaveType;
  /** Days per year (null = no limit, e.g. unpaid). */
  allowance: number | null;
  used: number;
  pending: number;
  remaining: number | null;
}

// ---------------------------------------------------------------- documents

export const DOCUMENT_CATEGORIES = [
  'contract',
  'identity',
  'certificate',
  'payslip',
  'other',
] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

/** Upload limits (enforced by the API; the UI checks first). */
export const DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
] as const;

export interface DocumentDto {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  category: DocumentCategory;
  mimeType: string;
  /** Bytes. */
  size: number;
  uploadedBy: string;
  /** ISO date-time. */
  uploadedAt: string;
}

// ---------------------------------------------------------------- progress report

export interface EmployeeReportDto {
  employee: Pick<
    EmployeeDto,
    'userId' | 'name' | 'employeeCode' | 'designation' | 'department' | 'joiningDate'
  >;
  /** ISO dates (YYYY-MM-DD), inclusive. */
  from: string;
  to: string;
  attendance: {
    workingDays: number;
    present: number;
    late: number;
    absent: number;
    leave: number;
    /** 0–100. */
    attendanceRate: number;
    /** 0–100: on-time check-ins out of check-ins. */
    punctuality: number;
    averageMinutes: number;
  };
  tasks: {
    assigned: number;
    completed: number;
    /** Open tasks past their due date. */
    overdue: number;
    /** 0–100: completed on or before the due date, out of completed tasks with a due date. */
    onTimeRate: number;
    points: number;
  };
  /** 0–100, weighted: attendance 40%, punctuality 20%, task completion 25%, on-time 15%. */
  score: number;
  rating: 'outstanding' | 'good' | 'average' | 'needs_improvement';
}
