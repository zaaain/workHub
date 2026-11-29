import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import { db, newId, save, type MockPayrollRun } from '@/mocks/db';
import { accountByTag, ensureChart, postVoucher } from '@/mocks/db/ledger';
import {
  computeRunPayslips,
  periodRange,
  toPayslipDto,
  toRunDetailDto,
  toRunDto,
} from '@/mocks/db/payroll';
import { ROLE_PERMISSIONS } from '@/mocks/db/permissions';
import { isModuleActive, type ApiResponse } from '@/types/contracts';
import { monthOf } from '@/utils/date';

import { apiUrl, errorResponse, guard, readBody, withMock } from './utils';

const runSchema = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM'),
});

const access = { company: true, module: 'payroll' } as const;

function findRun(companyId: string, id: string): MockPayrollRun | undefined {
  return db().payrollRuns.find((r) => r.companyId === companyId && r.id === id);
}

export const payrollHandlers = [
  http.get(
    apiUrl('/payroll/runs'),
    withMock(({ request }) => {
      const { company, error } = guard(request, { ...access, permission: 'payroll:read' });
      if (error) return error;
      const rows = db()
        .payrollRuns.filter((r) => r.companyId === company.id)
        .sort((a, b) => b.period.localeCompare(a.period))
        .map(toRunDto);
      return HttpResponse.json(rows satisfies ApiResponse<'GET /payroll/runs'>);
    }),
  ),

  http.post(
    apiUrl('/payroll/runs'),
    withMock(async ({ request }) => {
      const { company, error } = guard(request, { ...access, permission: 'payroll:run' });
      if (error) return error;
      const body = await readBody(request, runSchema);
      if (body.error) return body.error;
      const { period } = body.data;
      if (period > monthOf()) {
        return errorResponse(
          422,
          'VALIDATION_ERROR',
          'You cannot run payroll for a future month.',
          {
            period: 'You cannot run payroll for a future month.',
          },
        );
      }
      if (db().payrollRuns.some((r) => r.companyId === company.id && r.period === period)) {
        return errorResponse(409, 'RUN_EXISTS', 'Payroll for this month already exists.', {
          period: 'Payroll for this month already exists.',
        });
      }
      const payslips = computeRunPayslips(db(), company, period);
      if (payslips.length === 0) {
        return errorResponse(422, 'VALIDATION_ERROR', 'Nobody to pay for this month.', {
          period: 'Nobody to pay for this month.',
        });
      }
      const run: MockPayrollRun = {
        id: newId('run'),
        companyId: company.id,
        period,
        status: 'draft',
        createdAt: new Date().toISOString(),
        finalizedAt: null,
        paidAt: null,
        payslips,
      };
      db().payrollRuns.push(run);
      save();
      return HttpResponse.json(toRunDetailDto(run) satisfies ApiResponse<'POST /payroll/runs'>, {
        status: 201,
      });
    }),
  ),

  http.get(
    apiUrl('/payroll/runs/:id'),
    withMock(({ request, params }) => {
      const { company, error } = guard(request, { ...access, permission: 'payroll:read' });
      if (error) return error;
      const run = findRun(company.id, String(params.id));
      if (!run) return errorResponse(404, 'NOT_FOUND', 'Payroll run not found.');
      return HttpResponse.json(toRunDetailDto(run) satisfies ApiResponse<'GET /payroll/runs/:id'>);
    }),
  ),

  http.post(
    apiUrl('/payroll/runs/:id/recalculate'),
    withMock(({ request, params }) => {
      const { company, error } = guard(request, { ...access, permission: 'payroll:run' });
      if (error) return error;
      const run = findRun(company.id, String(params.id));
      if (!run) return errorResponse(404, 'NOT_FOUND', 'Payroll run not found.');
      if (run.status !== 'draft')
        return errorResponse(409, 'NOT_DRAFT', 'Only drafts can be recalculated.');
      run.payslips = computeRunPayslips(db(), company, run.period);
      save();
      return HttpResponse.json(
        toRunDetailDto(run) satisfies ApiResponse<'POST /payroll/runs/:id/recalculate'>,
      );
    }),
  ),

  http.post(
    apiUrl('/payroll/runs/:id/finalize'),
    withMock(({ request, params }) => {
      const { company, error } = guard(request, { ...access, permission: 'payroll:run' });
      if (error) return error;
      const run = findRun(company.id, String(params.id));
      if (!run) return errorResponse(404, 'NOT_FOUND', 'Payroll run not found.');
      if (run.status !== 'draft')
        return errorResponse(409, 'NOT_DRAFT', 'This run is already finalized.');
      run.status = 'finalized';
      run.finalizedAt = new Date().toISOString();
      save();
      return HttpResponse.json(
        toRunDetailDto(run) satisfies ApiResponse<'POST /payroll/runs/:id/finalize'>,
      );
    }),
  ),

  http.post(
    apiUrl('/payroll/runs/:id/pay'),
    withMock(({ request, params }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'payroll:run' });
      if (error) return error;
      const run = findRun(company.id, String(params.id));
      if (!run) return errorResponse(404, 'NOT_FOUND', 'Payroll run not found.');
      if (run.status !== 'finalized') {
        return errorResponse(409, 'NOT_FINALIZED', 'Finalize the run before paying it.');
      }
      run.status = 'paid';
      run.paidAt = new Date().toISOString();
      // With Accounting on, post the salary voucher: expense = net + tax, paid from the bank.
      if (isModuleActive('accounting', company.enabledModules)) {
        const state = db();
        ensureChart(state, company);
        const sums = toRunDto(run);
        const tax = run.payslips.reduce(
          (s, p) => s + (p.deductions.find((d) => d.code === 'tax')?.amount ?? 0),
          0,
        );
        const bank =
          state.banks.find((b) => b.companyId === company.id)?.accountId ??
          accountByTag(state, company.id, 'cash').id;
        const date = periodRange(run.period).to;
        postVoucher(state, {
          companyId: company.id,
          type: 'payment',
          date: date > run.paidAt.slice(0, 10) ? run.paidAt.slice(0, 10) : date,
          narration: `Salaries ${run.period} (${sums.employees} employees)`,
          reference: run.id,
          lines: [
            {
              accountId: accountByTag(state, company.id, 'salaries').id,
              debit: sums.net + tax,
              credit: 0,
              memo: '',
            },
            { accountId: bank, debit: 0, credit: sums.net, memo: 'Net salaries' },
            ...(tax > 0
              ? [
                  {
                    accountId: accountByTag(state, company.id, 'tax_payable').id,
                    debit: 0,
                    credit: tax,
                    memo: 'Income tax withheld',
                  },
                ]
              : []),
          ],
          source: 'payroll',
          createdBy: user.id,
        });
      }
      save();
      return HttpResponse.json(
        toRunDetailDto(run) satisfies ApiResponse<'POST /payroll/runs/:id/pay'>,
      );
    }),
  ),

  http.delete(
    apiUrl('/payroll/runs/:id'),
    withMock(({ request, params }) => {
      const { company, error } = guard(request, { ...access, permission: 'payroll:run' });
      if (error) return error;
      const run = findRun(company.id, String(params.id));
      if (!run) return errorResponse(404, 'NOT_FOUND', 'Payroll run not found.');
      if (run.status !== 'draft')
        return errorResponse(409, 'NOT_DRAFT', 'Only drafts can be deleted.');
      db().payrollRuns = db().payrollRuns.filter((r) => r.id !== run.id);
      save();
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  http.get(
    apiUrl('/payslips/me'),
    withMock(({ request }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'payroll:self' });
      if (error) return error;
      const rows = db()
        .payrollRuns.filter((r) => r.companyId === company.id && r.status !== 'draft')
        .sort((a, b) => b.period.localeCompare(a.period))
        .flatMap((run) =>
          run.payslips.filter((p) => p.userId === user.id).map((p) => toPayslipDto(run, p)),
        );
      return HttpResponse.json(rows satisfies ApiResponse<'GET /payslips/me'>);
    }),
  ),

  http.get(
    apiUrl('/payslips/:id'),
    withMock(({ request, params }) => {
      const { user, company, error } = guard(request, access);
      if (error) return error;
      const [runId = '', userId = ''] = String(params.id).split('--');
      const run = findRun(company.id, runId);
      const slip = run?.payslips.find((p) => p.userId === userId);
      const canReadAll = ROLE_PERMISSIONS[user.role].includes('payroll:read');
      const visible =
        run && slip && (canReadAll || (slip.userId === user.id && run.status !== 'draft'));
      if (!run || !slip || !visible) return errorResponse(404, 'NOT_FOUND', 'Payslip not found.');
      return HttpResponse.json(toPayslipDto(run, slip) satisfies ApiResponse<'GET /payslips/:id'>);
    }),
  ),
];
