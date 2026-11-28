import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { AppConfig } from '../config/app-config.js';
import { QUEUES } from './queues.js';

/**
 * BullMQ setup. Producers inject a queue with `@InjectQueue(QUEUES.mail)`; processors extend
 * `WorkerHost` with `@Processor(QUEUES.mail)`. Job payloads must carry `tenantId`.
 */
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        prefix: 'workhub',
        // BullMQ workers require maxRetriesPerRequest: null.
        connection: { url: config.env.REDIS_URL, maxRetriesPerRequest: null },
        defaultJobOptions: {
          attempts: 5,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      }),
    }),
    BullModule.registerQueue({ name: QUEUES.mail }),
  ],
  exports: [BullModule],
})
export class JobsModule {}
