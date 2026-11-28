import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { type OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';

import { parseAccessClaims } from '../common/auth/auth-user.js';

export const REALTIME_NAMESPACE = '/realtime';
export const tenantRoom = (tenantId: string) => `tenant:${tenantId}`;
export const userRoom = (userId: string) => `user:${userId}`;

/**
 * Socket.IO entry point (namespace `/realtime`, path `/socket.io`). Clients connect with
 * `io(url + '/realtime', { auth: { token: accessToken } })`. Each socket joins its tenant room and
 * its user room, so events never cross companies. CORS comes from CORS_ORIGINS (see RedisIoAdapter).
 */
@WebSocketGateway({ namespace: REALTIME_NAMESPACE })
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Namespace;

  constructor(private readonly jwt: JwtService) {}

  async handleConnection(client: Socket): Promise<void> {
    const auth = client.handshake.auth as { token?: unknown };
    const token = typeof auth.token === 'string' ? auth.token : '';
    try {
      const claims = parseAccessClaims(await this.jwt.verifyAsync<object>(token));
      if (!claims) throw new Error('bad claims');
      client.data = { userId: claims.sub, tenantId: claims.tid, role: claims.role };
      await client.join(userRoom(claims.sub));
      if (claims.tid) await client.join(tenantRoom(claims.tid));
    } catch {
      client.emit('error', { status: 401, code: 'UNAUTHORIZED', message: 'Invalid access token.' });
      client.disconnect(true);
      this.logger.debug(`Rejected socket ${client.id}`);
    }
  }

  /** Emit to every connected user of one company. */
  emitToTenant(tenantId: string, event: string, payload: unknown): void {
    this.server.to(tenantRoom(tenantId)).emit(event, payload);
  }

  /** Emit to one user (all their tabs/devices). */
  emitToUser(userId: string, event: string, payload: unknown): void {
    this.server.to(userRoom(userId)).emit(event, payload);
  }
}
