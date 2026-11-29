import { isModuleActive, monthlyFee, type ModuleKey, type Role } from '@/types/contracts';
import {
  addDays,
  addMonths,
  eachDay,
  isWeekend,
  monthOf,
  parseISODate,
  todayISO,
} from '@/utils/date';

import { defaultCatalog, feeFor } from './catalog';
import { seedAccounting } from './seedAccounting';
import { seedComms } from './seedComms';
import { seedHr } from './seedHr';
import { seedPayroll } from './seedPayroll';
import { seedTasks } from './seedTasks';

import type {
  MockAttendance,
  MockCompany,
  MockCompanySettings,
  MockDb,
  MockInvoice,
  MockUser,
} from './types';

/** The password of the three demo accounts. */
export const MOCK_PASSWORD = 'Password@123';

/** The ONLY accounts that can sign in out of the box (one per portal). */
export const DEMO_ACCOUNTS = [
  { email: 'superadmin@workhub.test', role: 'SUPER_ADMIN', portal: 'admin' },
  { email: 'admin@acme.test', role: 'COMPANY_ADMIN', portal: 'app' },
  { email: 'employee@acme.test', role: 'EMPLOYEE', portal: 'me' },
] as const;

/** Bump when the seed shape changes so stored mock data is rebuilt. */
export const DB_VERSION = 3;

/** How many past days of attendance the seed generates (always covers last month for payroll). */
const HISTORY_DAYS = 70;

function logo(letter: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="${color}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="system-ui,sans-serif" font-size="20" font-weight="700" fill="#fff">${letter}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function brandingFor(name: string, color: string) {
  return { logoUrl: logo(name.trim().charAt(0).toUpperCase() || 'C', color), primaryColor: color };
}

/** Deterministic 0..99 from a string, so the seed looks random but is stable. */
function roll(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return Math.abs(h) % 100;
}

function at(date: string, hours: number, minutes: number): string {
  const d = parseISODate(date);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

/** Default policies for a new company. */
export function defaultSettings(): MockCompanySettings {
  return {
    slogan: '',
    ntn: '',
    taxNumber: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    workStart: '09:00',
    graceMinutes: 15,
    leavePolicy: { annual: 14, sick: 8, casual: 10 },
    latesPerDeduction: 3,
  };
}

/**
 * One generated attendance day for a user. Past days are complete; today only has a check-in.
 * Returns null on weekends. Days covered by approved leave are `leave`.
 */
export function generateAttendance(
  user: MockUser,
  date: string,
  today: string,
  onLeave = false,
): MockAttendance | null {
  if (isWeekend(date) || !user.companyId) return null;
  const r = roll(`${user.id}:${date}`);
  const id = `att_${user.id}_${date}`;
  const base = { id, userId: user.id, companyId: user.companyId, date };
  if (onLeave) return { ...base, status: 'leave', checkIn: null, checkOut: null };
  if (r < 4) return { ...base, status: 'absent', checkIn: null, checkOut: null };
  const late = r < 22;
  const inMin = late ? 20 + (r % 55) : (r % 25) - 15; // minutes after 09:00
  const checkIn = at(date, 9, inMin);
  const worked = 8 * 60 + (r % 90);
  const checkOut = date === today ? null : at(date, 9, inMin + worked);
  return { ...base, status: late ? 'late' : 'present', checkIn, checkOut };
}

/** Users whose attendance is tracked: active company users of companies with Attendance on. */
export function tracksAttendance(user: MockUser, companies: readonly MockCompany[]): boolean {
  const company = companies.find((c) => c.id === user.companyId);
  return Boolean(
    company &&
    company.status !== 'suspended' &&
    user.status === 'active' &&
    !user.deletedAt &&
    isModuleActive('attendance', company.enabledModules),
  );
}

/** Invoice for one company and month; the bill is due on the 10th of the following month. */
export function makeInvoice(
  company: MockCompany,
  period: string,
  paidAt: string | null,
  amount: number = monthlyFee(company.enabledModules),
): MockInvoice {
  return {
    id: `inv_${company.id}_${period}`,
    companyId: company.id,
    period,
    amount,
    modules: [...company.enabledModules],
    dueDate: `${addMonths(period, 1)}-10`,
    paidAt,
  };
}

const ALL: ModuleKey[] = [
  'core',
  'team',
  'hr',
  'attendance',
  'payroll',
  'tasks',
  'comms',
  'accounting',
];

function user(
  id: string,
  name: string,
  email: string,
  role: Role,
  companyId: string | undefined,
  createdAt: string,
  extra: Partial<MockUser> = {},
): MockUser {
  return {
    id,
    name,
    email,
    role,
    ...(companyId ? { companyId } : {}),
    password: null,
    status: 'active',
    createdAt,
    ...extra,
  };
}

export function createSeed(today: string = todayISO()): MockDb {
  const ago = (days: number) => addDays(today, -days);

  const companies: MockCompany[] = [
    {
      id: 'cmp_acme',
      name: 'Acme Corporation',
      slug: 'acme',
      status: 'active',
      plan: 'suite',
      branding: brandingFor('Acme', '#0284c7'),
      enabledModules: ALL,
      settings: {
        ...defaultSettings(),
        slogan: 'Customer care that never sleeps',
        ntn: '4210987-6',
        taxNumber: 'STRN-3277876154321',
        address: 'Plot 12, Shahrah-e-Faisal, Karachi',
        phone: '+92 21 3456 7890',
        email: 'accounts@acme.test',
        website: 'https://acme.test',
      },
      createdAt: ago(260),
    },
    {
      id: 'cmp_beta',
      name: 'Beta Logistics',
      slug: 'beta',
      plan: 'modular',
      settings: defaultSettings(),
      status: 'trial',
      branding: brandingFor('Beta', '#7c3aed'),
      // Payroll is switched on but Attendance is not, so Payroll stays locked (dependency rule).
      enabledModules: ['core', 'team', 'tasks', 'payroll'],
      createdAt: ago(12),
    },
    {
      id: 'cmp_gamma',
      name: 'Gamma Call Center',
      slug: 'gamma',
      plan: 'modular',
      settings: defaultSettings(),
      status: 'active',
      branding: brandingFor('Gamma', '#059669'),
      enabledModules: ['core', 'team', 'hr', 'attendance', 'comms'],
      createdAt: ago(150),
    },
    {
      id: 'cmp_delta',
      name: 'Delta Retail',
      slug: 'delta',
      plan: 'modular',
      settings: defaultSettings(),
      status: 'suspended',
      branding: brandingFor('Delta', '#dc2626'),
      enabledModules: ['core', 'team', 'accounting'],
      createdAt: ago(120),
    },
  ];

  const acme = (id: string, name: string, role: Role = 'EMPLOYEE', extra: Partial<MockUser> = {}) =>
    user(
      id,
      name,
      `${name.split(' ')[0]?.toLowerCase() ?? id}@acme.test`,
      role,
      'cmp_acme',
      ago(200),
      extra,
    );

  const users: MockUser[] = [
    // ---- the 3 demo accounts (the only ones with a password) ----
    user(
      'usr_super',
      'Sana Platform',
      'superadmin@workhub.test',
      'SUPER_ADMIN',
      undefined,
      ago(300),
      {
        password: MOCK_PASSWORD,
      },
    ),
    user(
      'usr_acme_admin',
      'Ayesha Khan',
      'admin@acme.test',
      'COMPANY_ADMIN',
      'cmp_acme',
      ago(260),
      {
        password: MOCK_PASSWORD,
        phone: '+92 300 1234567',
      },
    ),
    user('usr_acme_emp', 'Zainab Raza', 'employee@acme.test', 'EMPLOYEE', 'cmp_acme', ago(240), {
      password: MOCK_PASSWORD,
      phone: '+92 321 7654321',
    }),

    // ---- seed data (cannot sign in) ----
    user('usr_support', 'Bilal Support', 'support@workhub.test', 'SUPPORT', undefined, ago(280)),
    user('usr_acme_hr', 'Hamza Ali', 'hr@acme.test', 'HR_MANAGER', 'cmp_acme', ago(250)),
    user('usr_acme_acc', 'Fatima Noor', 'accounts@acme.test', 'ACCOUNTANT', 'cmp_acme', ago(250)),
    user('usr_acme_lead', 'Usman Tariq', 'lead@acme.test', 'TEAM_LEAD', 'cmp_acme', ago(230)),
    acme('usr_acme_e1', 'Ali Hassan'),
    acme('usr_acme_e2', 'Sara Ahmed'),
    acme('usr_acme_e3', 'Bilal Qureshi'),
    acme('usr_acme_e4', 'Hina Malik'),
    acme('usr_acme_e5', 'Kamran Shah'),
    acme('usr_acme_e6', 'Nida Iqbal'),
    acme('usr_acme_e7', 'Faisal Javed', 'EMPLOYEE', { status: 'inactive' }),

    user(
      'usr_beta_admin',
      'Omar Siddiqui',
      'admin@beta.test',
      'COMPANY_ADMIN',
      'cmp_beta',
      ago(12),
    ),
    user('usr_beta_e1', 'Rida Aslam', 'rida@beta.test', 'EMPLOYEE', 'cmp_beta', ago(10)),
    user('usr_beta_e2', 'Saad Butt', 'saad@beta.test', 'EMPLOYEE', 'cmp_beta', ago(10)),

    user(
      'usr_gamma_admin',
      'Mehwish Akhtar',
      'admin@gamma.test',
      'COMPANY_ADMIN',
      'cmp_gamma',
      ago(150),
    ),
    ...['Adeel Raza', 'Maria Khan', 'Junaid Ali', 'Sobia Noor', 'Tariq Mehmood', 'Asma Javed'].map(
      (name, i) =>
        user(
          `usr_gamma_e${i + 1}`,
          name,
          `${name.split(' ')[0]?.toLowerCase() ?? i}@gamma.test`,
          'EMPLOYEE',
          'cmp_gamma',
          ago(140),
        ),
    ),

    user(
      'usr_delta_admin',
      'Imran Yousaf',
      'admin@delta.test',
      'COMPANY_ADMIN',
      'cmp_delta',
      ago(120),
    ),
    user('usr_delta_e1', 'Kiran Shah', 'kiran@delta.test', 'EMPLOYEE', 'cmp_delta', ago(118)),
  ];

  // ---- invoices: last 3 months + this month ----
  const thisMonth = monthOf(today);
  const paid = (period: string) => `${period}-05T10:00:00.000Z`;
  const byId = (id: string): MockCompany => {
    const found = companies.find((c) => c.id === id);
    if (!found) throw new Error(`seed: unknown company ${id}`);
    return found;
  };
  const invoices: MockInvoice[] = [];
  const now = `${today}T08:00:00.000Z`;
  const catalog = defaultCatalog(now);
  const suite = { name: 'WorkHub Complete Suite', price: 39000 };
  for (let m = -3; m <= 0; m++) {
    const period = addMonths(thisMonth, m);
    // Acme is on the complete suite and pays on time, including this month.
    const acme = byId('cmp_acme');
    invoices.push(
      makeInvoice(acme, period, paid(addMonths(period, 1 + (m === 0 ? -1 : 0))), suite.price),
    );
    // Gamma is one month behind: last month is overdue, this month is due.
    invoices.push(
      makeInvoice(byId('cmp_gamma'), period, m <= -2 ? paid(addMonths(period, 1)) : null),
    );
    // Delta stopped paying and was suspended (not billed this month).
    if (m < 0)
      invoices.push(
        makeInvoice(byId('cmp_delta'), period, m === -3 ? paid(addMonths(period, 1)) : null),
      );
  }
  // Beta is on trial: nothing billed yet.

  const db: MockDb = {
    version: DB_VERSION,
    seededOn: ago(HISTORY_DAYS + 1),
    companies,
    users,
    invoices,
    attendance: [],
    catalog,
    suite,
    moduleRequests: [
      {
        id: 'mreq_gamma_1',
        companyId: 'cmp_gamma',
        requestedBy: 'usr_gamma_admin',
        plan: 'modular',
        modules: ['core', 'team', 'hr', 'attendance', 'comms', 'tasks', 'payroll'],
        note: 'We want to run payroll and track tasks from next month.',
        status: 'pending',
        decisionNote: null,
        createdAt: `${ago(2)}T11:30:00.000Z`,
        decidedAt: null,
      },
    ],
    employees: [],
    leaves: [],
    documents: [],
    payrollRuns: [],
    projects: [],
    tasks: [],
    comments: [],
    channels: [],
    messages: [],
    reads: {},
    accounts: [],
    parties: [],
    banks: [],
    vouchers: [],
  };
  // Order matters: leave before attendance (leave days), attendance before payroll.
  seedHr(db, today);
  backfillAttendance(db, today);
  seedPayroll(db, today);
  seedTasks(db, today);
  seedComms(db, today);
  seedAccounting(db, today);
  // Keep invoices in line with the catalog prices.
  for (const inv of db.invoices) {
    const c = byId(inv.companyId);
    if (c.plan === 'modular') inv.amount = feeFor(db, 'modular', inv.modules);
  }
  return db;
}

/**
 * Generate attendance for every tracked user from the day after `db.seededOn` up to today.
 * The demo employee gets no record for today, so they can check in themselves.
 */
export function backfillAttendance(db: MockDb, today: string = todayISO()): void {
  if (db.seededOn >= today) return;
  const days = eachDay(addDays(db.seededOn, 1), today);
  const existing = new Set(db.attendance.map((a) => `${a.userId}:${a.date}`));
  const approved = db.leaves.filter((l) => l.status === 'approved');
  for (const u of db.users) {
    if (!tracksAttendance(u, db.companies)) continue;
    for (const date of days) {
      if (date < u.createdAt || existing.has(`${u.id}:${date}`)) continue;
      if (date === today && u.password !== null) continue; // users who can sign in check in themselves
      const onLeave = approved.some((l) => l.userId === u.id && l.from <= date && date <= l.to);
      const record = generateAttendance(u, date, today, onLeave);
      if (record) db.attendance.push(record);
    }
  }
  db.seededOn = today;
}
