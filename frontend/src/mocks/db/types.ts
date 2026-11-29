import type {
  AccountType,
  AttendanceStatus,
  BankAccountKind,
  BillingPlan,
  BrandingDto,
  CatalogStatus,
  ChannelType,
  CompanySettingsDto,
  CompanyStatus,
  DocumentCategory,
  EmployeeDto,
  LeaveStatus,
  LeaveType,
  ModuleKey,
  ModuleRequestStatus,
  PartyKind,
  PayslipDto,
  PayrollStatus,
  Role,
  TaskPriority,
  TaskStatus,
  TaskType,
  UserDto,
  UserStatus,
  VoucherSource,
  VoucherType,
} from '@/types/contracts';

/** Server-side records of the mock backend (what the real backend keeps in Postgres). */

export type MockCompanySettings = Omit<CompanySettingsDto, 'name' | 'logoUrl' | 'primaryColor'>;

export interface MockCompany {
  id: string;
  name: string;
  slug: string;
  status: CompanyStatus;
  plan: BillingPlan;
  branding: BrandingDto;
  enabledModules: ModuleKey[];
  settings: MockCompanySettings;
  createdAt: string;
}

export interface MockUser extends UserDto {
  role: Role;
  companyId?: string;
  /** null = the account cannot sign in (seed data only; not a demo account). */
  password: string | null;
  status: UserStatus;
  createdAt: string;
  /** Soft delete: set = removed from the company (cannot sign in, hidden from lists). */
  deletedAt?: string;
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

export interface MockCatalogModule {
  key: string;
  name: string;
  description: string;
  price: number;
  status: CatalogStatus;
  dependencies: string[];
  updatedAt: string;
}

export interface MockModuleRequest {
  id: string;
  companyId: string;
  requestedBy: string;
  plan: BillingPlan;
  modules: ModuleKey[];
  note: string | null;
  status: ModuleRequestStatus;
  decisionNote: string | null;
  createdAt: string;
  decidedAt: string | null;
}

/** HR fields kept per user (the rest of EmployeeDto comes from the user). */
export type MockEmployee = Omit<EmployeeDto, 'name' | 'email' | 'phone' | 'role' | 'status'> & {
  companyId: string;
};

export interface MockLeave {
  id: string;
  companyId: string;
  userId: string;
  type: LeaveType;
  from: string;
  to: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  decidedBy: string | null;
  decisionNote: string | null;
  createdAt: string;
}

export interface MockDocument {
  id: string;
  companyId: string;
  ownerId: string;
  name: string;
  category: DocumentCategory;
  mimeType: string;
  size: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface MockPayrollRun {
  id: string;
  companyId: string;
  period: string;
  status: PayrollStatus;
  createdAt: string;
  finalizedAt: string | null;
  paidAt: string | null;
  payslips: Omit<PayslipDto, 'status' | 'runId' | 'period'>[];
}

export interface MockProject {
  id: string;
  companyId: string;
  key: string;
  name: string;
  description: string;
  color: string;
  memberIds: string[];
  nextNumber: number;
  createdAt: string;
}

export interface MockTask {
  id: string;
  companyId: string;
  projectId: string;
  key: string;
  title: string;
  description: string;
  type: TaskType;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  reporterId: string;
  dueDate: string | null;
  labels: string[];
  points: number | null;
  order: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface MockComment {
  id: string;
  taskId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface MockChannel {
  id: string;
  companyId: string;
  type: ChannelType;
  name: string;
  description: string;
  /** Empty for announcements (everyone in the company). */
  memberIds: string[];
  createdAt: string;
}

export interface MockMessage {
  id: string;
  channelId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface MockAccount {
  id: string;
  companyId: string;
  code: string;
  name: string;
  type: AccountType;
  parentId: string | null;
  isGroup: boolean;
  system: boolean;
  /** Role of a built-in account, used to find it (cash, bank group, debtors, …). */
  tag?: string;
  description: string;
}

export interface MockParty {
  id: string;
  companyId: string;
  kind: PartyKind;
  accountId: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  cnic: string;
  ntn: string;
  status: 'active' | 'inactive';
}

export interface MockBank {
  id: string;
  companyId: string;
  accountId: string;
  title: string;
  bankName: string;
  accountNumber: string;
  branch: string;
  kind: BankAccountKind;
}

export interface MockVoucher {
  id: string;
  companyId: string;
  number: string;
  type: VoucherType;
  date: string;
  narration: string;
  reference: string;
  lines: { accountId: string; debit: number; credit: number; memo: string }[];
  source: VoucherSource;
  reversalOf: string | null;
  reversedBy: string | null;
  createdBy: string;
  createdAt: string;
}

export interface MockDb {
  version: number;
  /** Last day attendance was generated up to (see `backfillAttendance`). */
  seededOn: string;
  companies: MockCompany[];
  users: MockUser[];
  invoices: MockInvoice[];
  attendance: MockAttendance[];
  catalog: MockCatalogModule[];
  suite: { name: string; price: number };
  moduleRequests: MockModuleRequest[];
  employees: MockEmployee[];
  leaves: MockLeave[];
  documents: MockDocument[];
  payrollRuns: MockPayrollRun[];
  projects: MockProject[];
  tasks: MockTask[];
  comments: MockComment[];
  channels: MockChannel[];
  messages: MockMessage[];
  /** `${channelId}:${userId}` → ISO date-time of the last read. */
  reads: Record<string, string>;
  accounts: MockAccount[];
  parties: MockParty[];
  banks: MockBank[];
  vouchers: MockVoucher[];
}
