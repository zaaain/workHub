import { Controller, Get, HttpCode, Res } from '@nestjs/common';
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import type { ApiResponse } from '../../common/contracts/index.js';
import { Public } from '../../common/decorators/index.js';
import { HealthService } from './health.service.js';

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** Liveness: 200 whenever the process is up; `checks` reports dependencies. */
  @Get()
  @HttpCode(200)
  @ApiOkResponse({ description: 'API is running. `status` is `degraded` if a dependency is down.' })
  async get(): Promise<ApiResponse<'GET /health'>> {
    return this.health.check();
  }

  /** Readiness: 503 until Postgres and Redis are reachable (for load balancers / k8s). */
  @Get('ready')
  @ApiOkResponse({ description: 'All dependencies are up.' })
  @ApiServiceUnavailableResponse({ description: 'A dependency is down.' })
  async ready(@Res({ passthrough: true }) res: Response): Promise<ApiResponse<'GET /health'>> {
    const result = await this.health.check();
    res.status(result.status === 'ok' ? 200 : 503);
    return result;
  }
}
