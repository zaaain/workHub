import { http, HttpResponse } from 'msw';

import { expireAccessTokens, resetDb } from '@/mocks/db';

import { accountingHandlers } from './accounting';
import { adminHandlers } from './admin';
import { authHandlers } from './auth';
import { commsHandlers } from './comms';
import { companyHandlers } from './company';
import { employeeHandlers } from './employee';
import { hrHandlers } from './hr';
import { payrollHandlers } from './payroll';
import { taskHandlers } from './tasks';
import { apiUrl, guard, simulated, withMock } from './utils';

export { errorResponse } from './utils';

const devHandlers = [
  http.get(
    apiUrl('/dev/status/:code'),
    withMock(({ params }) => {
      const code = Number(params.code);
      if (code >= 200 && code < 300) return HttpResponse.json({ ok: true, status: code });
      return simulated(code);
    }),
  ),

  http.post(
    apiUrl('/dev/expire-token'),
    withMock(
      ({ request }) => {
        const { user, error } = guard(request);
        if (error) return error;
        expireAccessTokens(user.id);
        return HttpResponse.json({ ok: true });
      },
      { auth: true },
    ),
  ),

  http.post(
    apiUrl('/dev/reset-db'),
    withMock(
      () => {
        resetDb();
        return HttpResponse.json({ ok: true });
      },
      { auth: true },
    ),
  ),
];

/** Every mock endpoint. They implement `types/contracts` exactly, like the real backend. */
export const handlers = [
  ...authHandlers,
  ...adminHandlers,
  ...companyHandlers,
  ...employeeHandlers,
  ...hrHandlers,
  ...payrollHandlers,
  ...taskHandlers,
  ...commsHandlers,
  ...accountingHandlers,
  ...devHandlers,
];
