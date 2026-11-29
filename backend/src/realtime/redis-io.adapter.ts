import type { INestApplicationContext } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';

import { redisOptionsFromUrl } from '../database/redis.util.js';

/**
 * Socket.IO adapter: applies CORS from CORS_ORIGINS and, when Redis is reachable, the Redis
 * adapter so events reach clients connected to any API instance. Falls back to in-memory.
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly log = new Logger(RedisIoAdapter.name);
  private adapterConstructor: ReturnType<typeof createAdapter> | undefined;

  constructor(
    app: INestApplicationContext,
    private readonly corsOrigins: string[],
  ) {
    super(app);
  }

  async connectToRedis(redisUrl: string): Promise<void> {
    const options = {
      ...redisOptionsFromUrl(redisUrl),
      lazyConnect: true,
      maxRetriesPerRequest: 1,
    };
    const pub = new Redis(options);
    const sub = pub.duplicate();
    pub.on('error', () => undefined);
    sub.on('error', () => undefined);
    try {
      await Promise.all([pub.connect(), sub.connect()]);
      this.adapterConstructor = createAdapter(pub, sub);
      this.log.log('Socket.IO using the Redis adapter');
    } catch (error) {
      pub.disconnect();
      sub.disconnect();
      this.log.warn(`Redis unavailable, Socket.IO uses the in-memory adapter: ${String(error)}`);
    }
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const server = super.createIOServer(port, {
      ...options,
      cors: { origin: this.corsOrigins, credentials: true },
    } as ServerOptions);
    if (this.adapterConstructor) server.adapter(this.adapterConstructor);
    return server;
  }
}
