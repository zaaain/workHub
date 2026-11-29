import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import {
  companyUser,
  db,
  newId,
  save,
  userName,
  type MockChannel,
  type MockUser,
} from '@/mocks/db';
import { ROLE_PERMISSIONS } from '@/mocks/db/permissions';
import { MESSAGE_MAX_LENGTH, type ApiResponse, type ChannelDto } from '@/types/contracts';

import { apiUrl, errorResponse, guard, readBody, withMock } from './utils';

const access = { company: true, module: 'comms', permission: 'comms:read' } as const;

const channelSchema = z.object({
  type: z.enum(['announcement', 'group']),
  name: z.string().trim().min(2, 'Name is too short').max(60),
  description: z.string().trim().max(200).optional(),
  memberIds: z.array(z.string()).max(500),
});
const directSchema = z.object({ userId: z.string().min(1) });
const messageSchema = z.object({
  body: z.string().trim().min(1, 'Write a message').max(MESSAGE_MAX_LENGTH),
});

const canManage = (user: MockUser) => ROLE_PERMISSIONS[user.role].includes('comms:write');

/** Announcements and empty-member groups are company-wide. */
function isMember(channel: MockChannel, userId: string): boolean {
  return channel.memberIds.length === 0 || channel.memberIds.includes(userId);
}

function visibleChannels(user: MockUser, companyId: string): MockChannel[] {
  return db().channels.filter((c) => c.companyId === companyId && isMember(c, user.id));
}

function toChannelDto(channel: MockChannel, user: MockUser): ChannelDto {
  const state = db();
  const messages = state.messages
    .filter((m) => m.channelId === channel.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const lastRead = state.reads[`${channel.id}:${user.id}`] ?? '';
  const last = messages.at(-1);
  const other =
    channel.type === 'direct' ? channel.memberIds.find((id) => id !== user.id) : undefined;
  return {
    id: channel.id,
    type: channel.type,
    name: channel.type === 'direct' ? userName(other) : channel.name,
    description: channel.description,
    memberIds: channel.memberIds,
    unread: messages.filter((m) => m.createdAt > lastRead && m.authorId !== user.id).length,
    lastMessage: last
      ? { authorName: userName(last.authorId), body: last.body, createdAt: last.createdAt }
      : null,
    canPost: channel.type !== 'announcement' || canManage(user),
  };
}

export const commsHandlers = [
  http.get(
    apiUrl('/channels'),
    withMock(({ request }) => {
      const { user, company, error } = guard(request, access);
      if (error) return error;
      const order = { announcement: 0, group: 1, direct: 2 } as const;
      const rows = visibleChannels(user, company.id)
        .map((c) => toChannelDto(c, user))
        .sort(
          (a, b) =>
            order[a.type] - order[b.type] ||
            (b.lastMessage?.createdAt ?? '').localeCompare(a.lastMessage?.createdAt ?? ''),
        );
      return HttpResponse.json(rows satisfies ApiResponse<'GET /channels'>);
    }),
  ),

  http.post(
    apiUrl('/channels'),
    withMock(async ({ request }) => {
      const { user, company, error } = guard(request, { ...access, permission: 'comms:write' });
      if (error) return error;
      const body = await readBody(request, channelSchema);
      if (body.error) return body.error;
      // Announcements and groups without members are company-wide.
      const picked = body.data.memberIds.filter((id) => companyUser(company.id, id));
      const members =
        body.data.type === 'announcement' || picked.length === 0
          ? []
          : [...new Set([user.id, ...picked])];
      const channel: MockChannel = {
        id: newId('chn'),
        companyId: company.id,
        type: body.data.type,
        name: body.data.name,
        description: body.data.description ?? '',
        memberIds: members,
        createdAt: new Date().toISOString(),
      };
      db().channels.push(channel);
      save();
      return HttpResponse.json(
        toChannelDto(channel, user) satisfies ApiResponse<'POST /channels'>,
        {
          status: 201,
        },
      );
    }),
  ),

  http.post(
    apiUrl('/channels/direct'),
    withMock(async ({ request }) => {
      const { user, company, error } = guard(request, access);
      if (error) return error;
      const body = await readBody(request, directSchema);
      if (body.error) return body.error;
      const other = companyUser(company.id, body.data.userId);
      if (!other || other.id === user.id) {
        return errorResponse(422, 'VALIDATION_ERROR', 'Pick someone from your company.', {
          userId: 'Pick someone from your company.',
        });
      }
      const pair = [user.id, other.id].sort();
      let channel = db().channels.find(
        (c) =>
          c.companyId === company.id &&
          c.type === 'direct' &&
          [...c.memberIds].sort().join() === pair.join(),
      );
      if (!channel) {
        channel = {
          id: newId('chn'),
          companyId: company.id,
          type: 'direct',
          name: '',
          description: '',
          memberIds: pair,
          createdAt: new Date().toISOString(),
        };
        db().channels.push(channel);
        save();
      }
      return HttpResponse.json(
        toChannelDto(channel, user) satisfies ApiResponse<'POST /channels/direct'>,
      );
    }),
  ),

  http.get(
    apiUrl('/channels/:id/messages'),
    withMock(({ request, params }) => {
      const { user, company, error } = guard(request, access);
      if (error) return error;
      const channel = visibleChannels(user, company.id).find((c) => c.id === String(params.id));
      if (!channel) return errorResponse(404, 'NOT_FOUND', 'Channel not found.');
      const after = new URL(request.url).searchParams.get('after') ?? '';
      const rows = db()
        .messages.filter((m) => m.channelId === channel.id && m.createdAt > after)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .slice(-200)
        .map((m) => ({ ...m, authorName: userName(m.authorId) }));
      return HttpResponse.json(rows satisfies ApiResponse<'GET /channels/:id/messages'>);
    }),
  ),

  http.post(
    apiUrl('/channels/:id/messages'),
    withMock(async ({ request, params }) => {
      const { user, company, error } = guard(request, access);
      if (error) return error;
      const body = await readBody(request, messageSchema);
      if (body.error) return body.error;
      const channel = visibleChannels(user, company.id).find((c) => c.id === String(params.id));
      if (!channel) return errorResponse(404, 'NOT_FOUND', 'Channel not found.');
      if (channel.type === 'announcement' && !canManage(user)) {
        return errorResponse(403, 'READ_ONLY', 'Only admins and managers can post announcements.');
      }
      const message = {
        id: newId('msg'),
        channelId: channel.id,
        authorId: user.id,
        body: body.data.body,
        createdAt: new Date().toISOString(),
      };
      db().messages.push(message);
      db().reads[`${channel.id}:${user.id}`] = message.createdAt;
      save();
      return HttpResponse.json(
        { ...message, authorName: user.name } satisfies ApiResponse<'POST /channels/:id/messages'>,
        { status: 201 },
      );
    }),
  ),

  http.post(
    apiUrl('/channels/:id/read'),
    withMock(({ request, params }) => {
      const { user, company, error } = guard(request, access);
      if (error) return error;
      const channel = visibleChannels(user, company.id).find((c) => c.id === String(params.id));
      if (!channel) return errorResponse(404, 'NOT_FOUND', 'Channel not found.');
      db().reads[`${channel.id}:${user.id}`] = new Date().toISOString();
      save();
      return HttpResponse.json({ ok: true } satisfies ApiResponse<'POST /channels/:id/read'>);
    }),
  ),
];
