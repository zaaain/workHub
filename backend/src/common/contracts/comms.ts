/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

/**
 * `announcement`: everyone reads, only `comms:write` posts. `group`: members chat.
 * `direct`: two people.
 */
export const CHANNEL_TYPES = ['announcement', 'group', 'direct'] as const;
export type ChannelType = (typeof CHANNEL_TYPES)[number];

export interface ChannelDto {
  id: string;
  type: ChannelType;
  /** For `direct` channels: the other person's name. */
  name: string;
  description: string;
  memberIds: string[];
  unread: number;
  lastMessage: { authorName: string; body: string; createdAt: string } | null;
  canPost: boolean;
}

export interface MessageDto {
  id: string;
  channelId: string;
  authorId: string;
  authorName: string;
  /** Plain text (never rendered as HTML). */
  body: string;
  /** ISO date-time. */
  createdAt: string;
}

export interface CreateChannelRequestDto {
  type: Exclude<ChannelType, 'direct'>;
  name: string;
  description?: string;
  /** Ignored for announcements (everyone). */
  memberIds: string[];
}

export interface OpenDirectChannelRequestDto {
  userId: string;
}

export interface SendMessageRequestDto {
  body: string;
}

export const MESSAGE_MAX_LENGTH = 2000;
