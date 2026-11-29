import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createTestApp } from './test-app.js';

describe('API foundation (e2e)', () => {
  let app: INestApplication;
  let sign: Awaited<ReturnType<typeof createTestApp>>['sign'];

  beforeAll(async () => {
    ({ app, sign } = await createTestApp({
      dbUp: true,
      redisUp: true,
      modules: {
        acme: ['core', 'team', 'attendance', 'payroll'],
        beta: ['core', 'team', 'payroll'],
      },
    }));
  });
  afterAll(async () => {
    await app.close();
  });

  const get = (path: string) => request(app.getHttpServer()).get(path);

  it('unknown routes return the contract error shape', async () => {
    const res = await get('/api/v1/nope').expect(404);
    expect(res.body).toEqual({ status: 404, code: 'NOT_FOUND', message: expect.any(String) });
  });

  it('routes live under /api/v1 only', async () => {
    await get('/health').expect(404);
  });

  describe('guard chain: Auth -> Tenant -> Module -> Permission', () => {
    it('401 without a token', async () => {
      const res = await get('/api/v1/probe/payroll').expect(401);
      expect(res.body).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    });

    it('403 TENANT_MISMATCH when a company user targets another company', async () => {
      const res = await get('/api/v1/probe/payroll')
        .set('Authorization', `Bearer ${sign({ perms: ['payroll:run'] })}`)
        .set('X-Tenant-Id', 'beta')
        .expect(403);
      expect(res.body.code).toBe('TENANT_MISMATCH');
    });

    it('403 MODULE_NOT_ENABLED when the module (or a dependency) is off', async () => {
      const res = await get('/api/v1/probe/payroll')
        .set('Authorization', `Bearer ${sign({ tid: 'beta', perms: ['payroll:run'] })}`)
        .expect(403);
      expect(res.body).toMatchObject({ code: 'MODULE_NOT_ENABLED' });
      expect(res.body.message).toContain('attendance');
    });

    it('403 PERMISSION_DENIED without the permission', async () => {
      const res = await get('/api/v1/probe/payroll')
        .set('Authorization', `Bearer ${sign({ perms: ['payroll:read'] })}`)
        .expect(403);
      expect(res.body.code).toBe('PERMISSION_DENIED');
    });

    it('200 when everything passes; tenant reaches the request context', async () => {
      const res = await get('/api/v1/probe/payroll')
        .set('Authorization', `Bearer ${sign({ perms: ['payroll:run'] })}`)
        .expect(200);
      expect(res.body).toEqual({ tenantId: 'acme', contextTenant: 'acme' });
    });

    it('platform staff pick a company with X-Tenant-Id', async () => {
      const res = await get('/api/v1/probe/payroll')
        .set(
          'Authorization',
          `Bearer ${sign({ role: 'SUPER_ADMIN', tid: null, perms: ['payroll:run'] })}`,
        )
        .set('X-Tenant-Id', 'acme')
        .expect(200);
      expect(res.body.tenantId).toBe('acme');
    });
  });

  it('Zod validation errors are 422 with fields', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/probe/validate')
      .set('Authorization', `Bearer ${sign({ perms: ['payroll:read'] })}`)
      .send({ month: 'June' })
      .expect(422);
    expect(res.body).toEqual({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Some fields are invalid.',
      fields: { month: expect.any(String) },
    });
  });

  it('CORS allows configured origins with credentials, not others', async () => {
    const ok = await request(app.getHttpServer())
      .options('/api/v1/health')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'GET');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(ok.headers['access-control-allow-credentials']).toBe('true');
    const bad = await request(app.getHttpServer())
      .options('/api/v1/health')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'GET');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('sets security headers (helmet)', async () => {
    const res = await get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('serves the OpenAPI document outside production', async () => {
    const res = await get('/api/docs-json').expect(200);
    expect(res.body.info.title).toBe('WorkHub API');
    expect(Object.keys(res.body.paths)).toContain('/api/v1/health');
  });
});
