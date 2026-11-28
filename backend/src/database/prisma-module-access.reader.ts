import { Injectable } from '@nestjs/common';

import type { ModuleKey } from '../common/contracts/index.js';
import type { ModuleAccessReader } from '../common/guards/module-access.js';
import { PrismaService } from './prisma.service.js';

/** Enabled modules for a company, from CompanyModule. `core` is always included. */
@Injectable()
export class PrismaModuleAccessReader implements ModuleAccessReader {
  constructor(private readonly prisma: PrismaService) {}

  async getEnabledModules(tenantId: string): Promise<ModuleKey[]> {
    // TODO(phase 2): cache in Redis and invalidate when Super Admin toggles a module.
    const rows = await this.prisma.unscoped.companyModule.findMany({
      where: { tenantId, enabled: true },
      select: { module: true },
    });
    return ['core', ...rows.map((r) => r.module).filter((m) => m !== 'core')];
  }
}
