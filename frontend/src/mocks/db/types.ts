import type {
  AttendanceStatus,
  BrandingDto,
  CompanyStatus,
  ModuleKey,
  Role,
  UserDto,
  UserStatus,
} from '@/types/contracts';

/** Server-side records of the mock backend (what the real backend keeps in Postgres). */

export interface MockCompany {
  id: string;
  name: string;
  slug: string;
  status: CompanyStatus;
  branding: BrandingDto;
  enabledModules: ModuleKey[];
  createdAt: string;
}

export interface MockUser extends UserDto {
  role: Role;
  companyId?: string;
  /** null = the account cannot sign in (seed data only; not a demo account). */
  password: string | null;
  status: UserStatus;
  createdAt: string;
}

export interface MockInvoice {
  id: string;
  companyId: string;
  period: string;
  amount: number;
  modules: ModuleKey[];
  dueDate: string;
  paidAt: string | null;
}

export interface MockAttendance {
  id: string;
  userId: string;
  companyId: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  status: AttendanceStatus;
}

export interface MockDb {
  version: number;
  /** Last day attendance was generated up to (see `backfillAttendance`). */
  seededOn: string;
  companies: MockCompany[];
  users: MockUser[];
  invoices: MockInvoice[];
  attendance: MockAttendance[];
}
