import { z } from 'zod';

import { MESSAGE_MAX_LENGTH } from '@/types/contracts';

export const messageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'validation.messageRequired')
    .max(MESSAGE_MAX_LENGTH, 'validation.tooLong'),
});
export type MessageValues = z.infer<typeof messageSchema>;

export const channelSchema = z.object({
  type: z.enum(['announcement', 'group']),
  name: z.string().trim().min(2, 'validation.nameMin').max(60, 'validation.tooLong'),
  description: z.string().trim().max(200, 'validation.tooLong'),
  memberIds: z.array(z.string()),
});
export type ChannelValues = z.infer<typeof channelSchema>;
