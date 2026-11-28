/** Every BullMQ queue name. Add new queues here and register them in JobsModule. */
export const QUEUES = {
  /** Transactional email (invites, password reset) via SMTP. */
  mail: 'mail',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];
