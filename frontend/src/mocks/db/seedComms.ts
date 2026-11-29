import { addDays } from '@/utils/date';

import type { MockChannel, MockDb } from './types';

/** Every company with the Communication Hub gets these two channels. */
export function defaultChannels(companyId: string, createdAt: string): MockChannel[] {
  return [
    {
      id: `chn_${companyId}_announcements`,
      companyId,
      type: 'announcement',
      name: 'Announcements',
      description: 'Company-wide news. Only admins and managers can post.',
      memberIds: [],
      createdAt,
    },
    {
      id: `chn_${companyId}_general`,
      companyId,
      type: 'group',
      name: 'General',
      description: 'Everyone in the company.',
      memberIds: [],
      createdAt,
    },
  ];
}

export function seedComms(db: MockDb, today: string): void {
  const at = (days: number, hm: string) => `${addDays(today, days)}T${hm}:00.000Z`;
  for (const c of db.companies) {
    if (c.enabledModules.includes('comms'))
      db.channels.push(...defaultChannels(c.id, at(-60, '08:00')));
  }
  db.channels.push(
    {
      id: 'chn_acme_support',
      companyId: 'cmp_acme',
      type: 'group',
      name: 'Support floor',
      description: 'Inbound support team: shifts, escalations, quick questions.',
      memberIds: ['usr_acme_lead', 'usr_acme_emp', 'usr_acme_e2', 'usr_acme_e4', 'usr_acme_admin'],
      createdAt: at(-50, '08:00'),
    },
    {
      id: 'chn_acme_dm_admin_emp',
      companyId: 'cmp_acme',
      type: 'direct',
      name: '',
      description: '',
      memberIds: ['usr_acme_admin', 'usr_acme_emp'],
      createdAt: at(-5, '08:00'),
    },
  );
  const m = (id: string, channelId: string, authorId: string, body: string, createdAt: string) => ({
    id,
    channelId,
    authorId,
    body,
    createdAt,
  });
  db.messages.push(
    m(
      'msg_1',
      'chn_cmp_acme_announcements',
      'usr_acme_admin',
      'Welcome to WorkHub! Attendance, leave, payslips and tasks are all here now.',
      at(-30, '09:00'),
    ),
    m(
      'msg_2',
      'chn_cmp_acme_announcements',
      'usr_acme_hr',
      'Reminder: submit leave requests at least 3 days in advance so we can plan the roster.',
      at(-7, '10:15'),
    ),
    m(
      'msg_3',
      'chn_cmp_acme_announcements',
      'usr_acme_acc',
      'Salaries for last month have been transferred. Your payslip is in the Payslips section.',
      at(-2, '16:40'),
    ),
    m(
      'msg_4',
      'chn_cmp_acme_general',
      'usr_acme_e1',
      'Lunch order from the dhaba at 1:30 — who is in?',
      at(-1, '12:05'),
    ),
    m('msg_5', 'chn_cmp_acme_general', 'usr_acme_e3', 'Count me in 🙌', at(-1, '12:07')),
    m(
      'msg_6',
      'chn_acme_support',
      'usr_acme_lead',
      'Heavy queue expected after 6pm because of the billing SMS. Please stay till 7.',
      at(0, '07:30'),
    ),
    m('msg_7', 'chn_acme_support', 'usr_acme_e2', 'Noted 👍', at(0, '07:45')),
    m(
      'msg_8',
      'chn_acme_dm_admin_emp',
      'usr_acme_admin',
      'Great work on the refund script, Zainab.',
      at(-1, '17:00'),
    ),
  );
}
