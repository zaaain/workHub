import { Global, Module } from '@nestjs/common';

import { MODULE_ACCESS_READER } from '../common/guards/module-access.js';
import { PrismaModuleAccessReader } from './prisma-module-access.reader.js';
import { PrismaService } from './prisma.service.js';
import { RedisService } from './redis.service.js';

@Global()
@Module({
  providers: [
    PrismaService,
    RedisService,
    { provide: MODULE_ACCESS_READER, useClass: PrismaModuleAccessReader },
  ],
  exports: [PrismaService, RedisService, MODULE_ACCESS_READER],
})
export class DatabaseModule {}
