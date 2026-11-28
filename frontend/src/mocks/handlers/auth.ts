import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import {
  findCompany,
  findUserByEmail,
  findUserById,
  loginResponseFor,
  publicUser,
  refreshCookie,
  save,
  sessionFor,
} from '@/mocks/db';
import type { ApiResponse } from '@/types/contracts';

import {
  apiUrl,
  errorResponse,
  guard,
  readBody,
  simulated,
  validationError,
  withMock,
} from './utils';

const loginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const passwordRule = z.string().min(8, 'Must be at least 8 characters');

export const authHandlers = [
  http.post(
    apiUrl('/auth/login'),
    withMock(
      async ({ request }) => {
        const parsed = loginSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return validationError(parsed.error);
        const { email, password } = parsed.data;
        if (email === 'error500@workhub.test') return simulated(500);
        const user = findUserByEmail(email);
        if (!user?.password || user.password !== password) {
          return errorResponse(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
        }
        if (user.status !== 'active') {
          return errorResponse(403, 'ACCOUNT_DISABLED', 'This account has been deactivated.');
        }
        if (findCompany(user.companyId)?.status === 'suspended') {
          return errorResponse(403, 'COMPANY_SUSPENDED', 'Your company account is suspended.');
        }
        refreshCookie.set(user.id);
        return HttpResponse.json(loginResponseFor(user) satisfies ApiResponse<'POST /auth/login'>);
      },
      { auth: true },
    ),
  ),

  http.post(
    apiUrl('/auth/refresh'),
    withMock(
      () => {
        const userId = refreshCookie.get();
        const user = userId ? findUserById(userId) : undefined;
        if (user?.status !== 'active') {
          return errorResponse(401, 'REFRESH_INVALID', 'No active session.');
        }
        return HttpResponse.json({
          accessToken: loginResponseFor(user).accessToken,
        } satisfies ApiResponse<'POST /auth/refresh'>);
      },
      { auth: true },
    ),
  ),

  http.get(
    apiUrl('/auth/me'),
    withMock(
      ({ request }) => {
        const { user, error } = guard(request);
        if (error) return error;
        return HttpResponse.json(sessionFor(user) satisfies ApiResponse<'GET /auth/me'>);
      },
      { auth: true },
    ),
  ),

  http.post(
    apiUrl('/auth/logout'),
    withMock(
      () => {
        refreshCookie.clear();
        return new HttpResponse(null, { status: 204 });
      },
      { auth: true },
    ),
  ),

  http.post(
    apiUrl('/auth/forgot-password'),
    withMock(
      async ({ request }) => {
        const { error } = await readBody(
          request,
          z.object({ email: z.email('Enter a valid email address') }),
        );
        if (error) return error;
        // Always 200 so the endpoint cannot be used to discover accounts.
        return HttpResponse.json({ ok: true } satisfies ApiResponse<'POST /auth/forgot-password'>);
      },
      { auth: true },
    ),
  ),

  http.post(
    apiUrl('/auth/reset-password'),
    withMock(
      async ({ request }) => {
        const { data, error } = await readBody(
          request,
          z.object({ token: z.string().min(1), password: passwordRule }),
        );
        if (error) return error;
        if (data.token === 'expired') {
          return errorResponse(
            422,
            'TOKEN_EXPIRED',
            'This reset link has expired. Request a new one.',
          );
        }
        return HttpResponse.json({ ok: true } satisfies ApiResponse<'POST /auth/reset-password'>);
      },
      { auth: true },
    ),
  ),

  // ---------------- profile (any signed-in user) ----------------
  http.patch(
    apiUrl('/profile'),
    withMock(async ({ request }) => {
      const { user, error } = guard(request);
      if (error) return error;
      const body = await readBody(
        request,
        z.object({
          name: z.string().trim().min(2, 'Name is too short').max(80),
          phone: z.string().trim().max(30).optional(),
        }),
      );
      if (body.error) return body.error;
      user.name = body.data.name;
      if (body.data.phone) user.phone = body.data.phone;
      else delete user.phone;
      save();
      return HttpResponse.json(publicUser(user) satisfies ApiResponse<'PATCH /profile'>);
    }),
  ),

  http.post(
    apiUrl('/profile/change-password'),
    withMock(async ({ request }) => {
      const { user, error } = guard(request);
      if (error) return error;
      const body = await readBody(
        request,
        z.object({ currentPassword: z.string().min(1), newPassword: passwordRule }),
      );
      if (body.error) return body.error;
      if (user.password !== body.data.currentPassword) {
        return errorResponse(422, 'WRONG_PASSWORD', 'Your current password is incorrect.', {
          currentPassword: 'Your current password is incorrect.',
        });
      }
      if (body.data.newPassword === body.data.currentPassword) {
        return errorResponse(422, 'VALIDATION_ERROR', 'Some fields are invalid.', {
          newPassword: 'Choose a password you have not used before.',
        });
      }
      user.password = body.data.newPassword;
      save();
      return HttpResponse.json({ ok: true } satisfies ApiResponse<'POST /profile/change-password'>);
    }),
  ),
];
