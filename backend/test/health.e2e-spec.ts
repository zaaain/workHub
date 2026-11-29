import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

import type { HealthResponseDto } from '../src/common/contracts/index.js';
import { createTestApp, type Fakes } from './test-app.js';

describe('GET /api/v1/health', () => {
  let app: INestApplication;
  const fakes: Fakes = { dbUp: true, redisUp: true, modules: {} };

  beforeAll(async () => {
    ({ app } = await createTestApp(fakes));
  });
  afterAll(async () => {
    await app.close();
  });

  it('returns 200 with status, version and dependency checks (no auth needed)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    const body = res.body as HealthResponseDto;
    expect(body).toMatchObject({
      status: 'ok',
      version: '9.9.9-test',
      checks: { database: 'up', redis: 'up' },
    });
    expect(typeof body.uptimeSeconds).toBe('number');
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('stays 200 but reports degraded when a dependency is down; /ready returns 503', async () => {
    fakes.dbUp = false;
    const live = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(live.body).toMatchObject({
      status: 'degraded',
      checks: { database: 'down', redis: 'up' },
    });
    await request(app.getHttpServer()).get('/api/v1/health/ready').expect(503);
    fakes.dbUp = true;
    await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200);
  });

  it('echoes a safe incoming x-request-id', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('x-request-id', 'trace-12345678');
    expect(res.headers['x-request-id']).toBe('trace-12345678');
  });
});
