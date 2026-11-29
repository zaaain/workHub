import type { TaskPriority, TaskStatus, TaskType } from '@/types/contracts';
import { addDays } from '@/utils/date';

import type { MockDb, MockProject, MockTask } from './types';

type Row = [
  title: string,
  type: TaskType,
  status: TaskStatus,
  priority: TaskPriority,
  assignee: string | null,
  /** Due date offset from today (days), or null. */
  due: number | null,
  points: number | null,
  labels: string[],
];

const PROJECTS: { project: Omit<MockProject, 'nextNumber'>; rows: Row[] }[] = [
  {
    project: {
      id: 'prj_ops',
      companyId: 'cmp_acme',
      key: 'OPS',
      name: 'Call Centre Operations',
      description: 'Day-to-day improvements for the inbound and outbound floors.',
      color: '#0284c7',
      memberIds: [
        'usr_acme_admin',
        'usr_acme_lead',
        'usr_acme_emp',
        'usr_acme_e1',
        'usr_acme_e2',
        'usr_acme_e3',
        'usr_acme_e4',
      ],
      createdAt: '',
    },
    rows: [
      [
        'Update the refund call script',
        'task',
        'in_progress',
        'high',
        'usr_acme_emp',
        2,
        3,
        ['script'],
      ],
      [
        'Shadow two new joiners on the inbound floor',
        'task',
        'todo',
        'medium',
        'usr_acme_emp',
        5,
        2,
        ['training'],
      ],
      [
        'Tag every billing complaint in the CRM',
        'task',
        'review',
        'medium',
        'usr_acme_emp',
        1,
        2,
        [],
      ],
      [
        'Reduce average hold time below 45s',
        'story',
        'in_progress',
        'urgent',
        'usr_acme_lead',
        10,
        8,
        ['kpi'],
      ],
      ['IVR drops calls after option 3', 'bug', 'todo', 'urgent', 'usr_acme_e2', -1, 3, ['ivr']],
      ['Weekly QA sample: 20 calls', 'task', 'done', 'medium', 'usr_acme_emp', -6, 2, ['qa']],
      ['Prepare the Eid shift roster', 'task', 'done', 'high', 'usr_acme_lead', -10, 3, ['roster']],
      ['Callback queue is not prioritised', 'bug', 'backlog', 'high', null, null, 5, ['ivr']],
      [
        'Outbound campaign: renewals list',
        'story',
        'todo',
        'medium',
        'usr_acme_e1',
        7,
        5,
        ['sales'],
      ],
      ['Customer satisfaction survey after calls', 'story', 'backlog', 'low', null, null, 8, []],
      ['Archive last quarter’s recordings', 'task', 'done', 'low', 'usr_acme_e4', -3, 1, []],
      [
        'Train the team on the new refund policy',
        'task',
        'done',
        'medium',
        'usr_acme_emp',
        -15,
        2,
        ['training'],
      ],
    ],
  },
  {
    project: {
      id: 'prj_web',
      companyId: 'cmp_acme',
      key: 'WEB',
      name: 'Customer Portal Revamp',
      description: 'New self-service portal so customers can track tickets.',
      color: '#7c3aed',
      memberIds: ['usr_acme_admin', 'usr_acme_e5', 'usr_acme_lead', 'usr_acme_emp'],
      createdAt: '',
    },
    rows: [
      ['Ticket status page', 'story', 'in_progress', 'high', 'usr_acme_e5', 4, 5, ['frontend']],
      ['Login with mobile OTP', 'story', 'todo', 'high', 'usr_acme_e5', 12, 8, ['auth']],
      [
        'Write FAQ content for the portal',
        'task',
        'todo',
        'medium',
        'usr_acme_emp',
        8,
        3,
        ['content'],
      ],
      ['Portal is slow on 3G', 'bug', 'backlog', 'medium', null, null, 3, ['performance']],
      ['Design review with the support team', 'task', 'done', 'medium', 'usr_acme_lead', -4, 1, []],
      ['Choose the hosting provider', 'task', 'done', 'low', 'usr_acme_admin', -20, 1, []],
    ],
  },
  {
    project: {
      id: 'prj_qa',
      companyId: 'cmp_acme',
      key: 'QA',
      name: 'Quality Audit Q4',
      description: 'Quarterly audit of call quality and compliance.',
      color: '#059669',
      memberIds: ['usr_acme_e3', 'usr_acme_lead', 'usr_acme_hr', 'usr_acme_admin'],
      createdAt: '',
    },
    rows: [
      ['Define the audit checklist', 'task', 'done', 'high', 'usr_acme_e3', -12, 2, []],
      ['Audit 100 inbound calls', 'task', 'in_progress', 'high', 'usr_acme_e3', 3, 8, []],
      ['Compliance gaps report', 'story', 'backlog', 'medium', null, 20, 5, ['report']],
    ],
  },
];

export function seedTasks(db: MockDb, today: string): void {
  const stamp = (offset: number, hour = 10) =>
    `${addDays(today, offset)}T${String(hour).padStart(2, '0')}:00:00.000Z`;
  for (const { project, rows } of PROJECTS) {
    db.projects.push({ ...project, createdAt: stamp(-40), nextNumber: rows.length + 1 });
    const orderIn: Partial<Record<TaskStatus, number>> = {};
    rows.forEach(([title, type, status, priority, assignee, due, points, labels], i) => {
      const order = (orderIn[status] = (orderIn[status] ?? -1) + 1);
      const created = -30 + i;
      const task: MockTask = {
        id: `tsk_${project.key.toLowerCase()}_${i + 1}`,
        companyId: project.companyId,
        projectId: project.id,
        key: `${project.key}-${i + 1}`,
        title,
        description: '',
        type,
        status,
        priority,
        assigneeId: assignee,
        reporterId: 'usr_acme_lead',
        dueDate: due === null ? null : addDays(today, due),
        labels,
        points,
        order,
        createdAt: stamp(created),
        updatedAt: stamp(Math.min(0, (due ?? 0) - 1)),
        // Done tasks finished a day before (or after, for some) their due date.
        completedAt:
          status === 'done' ? stamp(Math.min(-1, (due ?? -1) + (i % 3 === 0 ? 1 : -1)), 16) : null,
      };
      db.tasks.push(task);
    });
  }
  const first = db.tasks.find((t) => t.key === 'OPS-1');
  if (first) {
    first.description =
      'Customers are confused about the 7-day refund window. Rewrite the opening and the closing of the script, then send it to QA for review.';
    db.comments.push(
      {
        id: 'cmt_1',
        taskId: first.id,
        authorId: 'usr_acme_lead',
        body: 'Please keep the greeting the same — only the refund part changes.',
        createdAt: stamp(-2, 11),
      },
      {
        id: 'cmt_2',
        taskId: first.id,
        authorId: 'usr_acme_emp',
        body: 'Got it. First draft is in the shared drive.',
        createdAt: stamp(-1, 15),
      },
    );
  }
}
