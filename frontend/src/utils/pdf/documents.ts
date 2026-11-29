import type {
  EmployeeReportDto,
  LedgerDto,
  OutstandingRowDto,
  PartyDto,
  PayslipDto,
  VoucherDto,
} from '@/types/contracts';

import {
  createPdf,
  finish,
  infoGrid,
  pdfAmount,
  pdfDate,
  pdfMoney,
  pdfPeriod,
  signatures,
  totalBox,
  type PdfCompany,
} from './base';

export type { PdfCompany } from './base';

/** English labels for pay line codes (PDFs are always English). */
export const PAY_LINE_LABELS: Record<string, string> = {
  basic: 'Basic salary',
  house: 'House rent allowance',
  transport: 'Transport allowance',
  medical: 'Medical allowance',
  absent: 'Absent / unpaid leave',
  late: 'Late arrivals',
  tax: 'Income tax',
};

const title = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/* ------------------------------------------------------------------------------ payslip */

export async function payslipPdf(company: PdfCompany, slip: PayslipDto): Promise<void> {
  const pdf = await createPdf(company, 'Payslip', `Pay period: ${pdfPeriod(slip.period)}`);
  infoGrid(pdf, [
    ['Employee', slip.employeeName],
    ['Employee code', slip.employeeCode],
    ['Designation', slip.designation],
    ['Department', title(slip.department)],
    ['Bank account', slip.bankAccount],
    ['Status', title(slip.status)],
  ]);
  pdf.table({
    startY: pdf.y,
    head: [['Working days', 'Present', 'Paid leave', 'Unpaid / absent', 'Late arrivals']],
    body: [
      [slip.workingDays, slip.presentDays, slip.leaveDays, slip.unpaidDays, slip.lateCount].map(
        String,
      ),
    ],
    styles: { halign: 'center', fontSize: 9 },
  });

  const rows = Math.max(slip.earnings.length, slip.deductions.length);
  const body = Array.from({ length: rows }, (_, i) => {
    const e = slip.earnings[i];
    const d = slip.deductions[i];
    return [
      e ? (PAY_LINE_LABELS[e.code] ?? title(e.code)) : '',
      e ? pdfMoney(e.amount) : '',
      d ? (PAY_LINE_LABELS[d.code] ?? title(d.code)) : '',
      d ? pdfMoney(d.amount) : '',
    ];
  });
  pdf.table({
    startY: pdf.y,
    head: [['Earnings', 'Amount', 'Deductions', 'Amount']],
    body,
    foot: [['Gross pay', pdfMoney(slip.gross), 'Total deductions', pdfMoney(slip.totalDeductions)]],
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' }, 3: { halign: 'right' } },
  });
  totalBox(
    pdf,
    'Net pay',
    pdfMoney(slip.net),
    `Transferred to ${slip.bankAccount || 'the employee'}`,
  );
  signatures(pdf, ['Prepared by', 'Approved by', 'Employee signature']);
  finish(pdf, `payslip-${slip.employeeCode}-${slip.period}.pdf`);
}

/* ------------------------------------------------------------------------------ progress report */

export async function progressReportPdf(company: PdfCompany, r: EmployeeReportDto): Promise<void> {
  const pdf = await createPdf(company, 'Progress report', `${pdfDate(r.from)} – ${pdfDate(r.to)}`);
  infoGrid(pdf, [
    ['Employee', r.employee.name],
    ['Employee code', r.employee.employeeCode],
    ['Designation', r.employee.designation],
    ['Department', title(r.employee.department)],
    ['Joined', pdfDate(r.employee.joiningDate)],
    ['Rating', title(r.rating)],
  ]);
  totalBox(
    pdf,
    'Overall score',
    `${r.score} / 100`,
    'Attendance 40% · Punctuality 20% · Task completion 25% · On-time delivery 15%',
  );
  const a = r.attendance;
  pdf.table({
    startY: pdf.y,
    head: [['Attendance', 'Value']],
    body: [
      ['Working days', String(a.workingDays)],
      ['Present (on time)', String(a.present)],
      ['Late arrivals', String(a.late)],
      ['On leave', String(a.leave)],
      ['Absent', String(a.absent)],
      ['Attendance rate', `${a.attendanceRate}%`],
      ['Punctuality', `${a.punctuality}%`],
      [
        'Average day',
        `${Math.floor(a.averageMinutes / 60)}h ${String(a.averageMinutes % 60).padStart(2, '0')}m`,
      ],
    ],
    columnStyles: { 1: { halign: 'right' } },
  });
  const t = r.tasks;
  pdf.table({
    startY: pdf.y,
    head: [['Tasks', 'Value']],
    body: [
      ['Assigned in period', String(t.assigned)],
      ['Completed', String(t.completed)],
      ['Overdue (open)', String(t.overdue)],
      ['Delivered on time', `${t.onTimeRate}%`],
      ['Story points delivered', String(t.points)],
    ],
    columnStyles: { 1: { halign: 'right' } },
  });
  signatures(pdf, ['Line manager', 'HR', 'Employee']);
  finish(pdf, `progress-${r.employee.employeeCode}-${r.from}-${r.to}.pdf`);
}

/* ------------------------------------------------------------------------------ ledger / statement */

export async function ledgerPdf(
  company: PdfCompany,
  ledger: LedgerDto,
  party?: Pick<PartyDto, 'name' | 'kind' | 'phone' | 'address' | 'ntn'>,
): Promise<void> {
  const heading = party ? 'Account statement' : 'General ledger';
  const pdf = await createPdf(company, heading, `${pdfDate(ledger.from)} – ${pdfDate(ledger.to)}`);
  infoGrid(
    pdf,
    party
      ? [
          [party.kind === 'customer' ? 'Customer' : 'Supplier', party.name],
          ['Account', ledger.account.code],
          ['Phone', party.phone],
          ['NTN', party.ntn],
          ['Address', party.address],
        ]
      : [
          ['Account', `${ledger.account.code} — ${ledger.account.name}`],
          ['Type', title(ledger.account.type)],
        ],
  );
  pdf.table({
    startY: pdf.y,
    head: [['Date', 'Voucher', 'Narration', 'Debit', 'Credit', 'Balance']],
    body: [
      ['', '', 'Opening balance', '', '', pdfAmount(ledger.opening)],
      ...ledger.entries.map((e) => [
        pdfDate(e.date),
        e.voucherNumber,
        e.narration,
        pdfAmount(e.debit),
        pdfAmount(e.credit),
        pdfAmount(e.balance),
      ]),
    ],
    foot: [
      [
        '',
        '',
        'Totals / closing balance',
        pdfAmount(ledger.totalDebit),
        pdfAmount(ledger.totalCredit),
        pdfAmount(ledger.closing),
      ],
    ],
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 62 },
      1: { cellWidth: 52 },
      3: { halign: 'right', cellWidth: 66 },
      4: { halign: 'right', cellWidth: 66 },
      5: { halign: 'right', cellWidth: 74 },
    },
  });
  if (party) {
    const due = ledger.closing;
    totalBox(
      pdf,
      party.kind === 'customer'
        ? due >= 0
          ? 'Amount due from you'
          : 'Advance held'
        : due >= 0
          ? 'Amount payable'
          : 'Advance paid',
      pdfMoney(Math.abs(due), 2),
      party.kind === 'customer' ? 'Please quote the voucher numbers with your payment.' : undefined,
    );
  }
  finish(pdf, `${party ? 'statement' : 'ledger'}-${ledger.account.code}-${ledger.to}.pdf`);
}

export async function outstandingPdf(
  company: PdfCompany,
  kind: 'customer' | 'supplier',
  rows: readonly OutstandingRowDto[],
  asOf: string,
): Promise<void> {
  const pdf = await createPdf(
    company,
    kind === 'customer' ? 'Receivables' : 'Payables',
    `Outstanding as of ${pdfDate(asOf)}`,
    'landscape',
  );
  const sum = (
    k: keyof Pick<
      OutstandingRowDto,
      'balance' | 'current' | 'days31to60' | 'days61to90' | 'over90'
    >,
  ) => rows.reduce((s, r) => s + r[k], 0);
  pdf.table({
    startY: pdf.y,
    head: [
      [
        'Code',
        kind === 'customer' ? 'Customer' : 'Supplier',
        'Phone',
        '0–30 days',
        '31–60',
        '61–90',
        '90+',
        'Balance',
        'Last activity',
      ],
    ],
    body: rows.map((r) => [
      r.code,
      r.name,
      r.phone,
      pdfAmount(r.current),
      pdfAmount(r.days31to60),
      pdfAmount(r.days61to90),
      pdfAmount(r.over90),
      pdfAmount(r.balance),
      r.lastActivity ? pdfDate(r.lastActivity) : '-',
    ]),
    foot: [
      [
        '',
        'Total',
        '',
        pdfAmount(sum('current')),
        pdfAmount(sum('days31to60')),
        pdfAmount(sum('days61to90')),
        pdfAmount(sum('over90')),
        pdfAmount(sum('balance')),
        '',
      ],
    ],
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right', fontStyle: 'bold' },
    },
  });
  finish(pdf, `${kind === 'customer' ? 'receivables' : 'payables'}-${asOf}.pdf`);
}

export async function voucherPdf(company: PdfCompany, v: VoucherDto): Promise<void> {
  const names = {
    journal: 'Journal voucher',
    payment: 'Payment voucher',
    receipt: 'Receipt voucher',
  } as const;
  const pdf = await createPdf(company, names[v.type], `${v.number} · ${pdfDate(v.date)}`);
  infoGrid(pdf, [
    ['Narration', v.narration],
    ['Reference', v.reference],
    ['Entered by', v.createdBy],
    ['Source', title(v.source)],
  ]);
  pdf.table({
    startY: pdf.y,
    head: [['Account', 'Name', 'Memo', 'Debit', 'Credit']],
    body: v.lines.map((l) => [
      l.accountCode,
      l.accountName,
      l.memo,
      pdfAmount(l.debit),
      pdfAmount(l.credit),
    ]),
    foot: [['', '', 'Total', pdfAmount(v.total), pdfAmount(v.total)]],
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' } },
  });
  signatures(pdf, ['Prepared by', 'Checked by', 'Approved by']);
  finish(pdf, `${v.number}.pdf`);
}
