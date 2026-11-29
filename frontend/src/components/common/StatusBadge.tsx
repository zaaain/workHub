import { useTranslation } from 'react-i18next';

import type {
  AttendanceStatus,
  BillingStatus,
  CatalogStatus,
  CompanyStatus,
  LeaveStatus,
  PayrollStatus,
  UserStatus,
} from '@/types/contracts';

import { Badge, type BadgeProps } from './Badge';

export type AnyStatus =
  | CompanyStatus
  | BillingStatus
  | AttendanceStatus
  | UserStatus
  | LeaveStatus
  | PayrollStatus
  | CatalogStatus;

const VARIANT: Record<AnyStatus, NonNullable<BadgeProps['variant']>> = {
  active: 'success',
  trial: 'warning',
  suspended: 'destructive',
  paid: 'success',
  due: 'warning',
  overdue: 'destructive',
  none: 'secondary',
  present: 'success',
  late: 'warning',
  absent: 'destructive',
  leave: 'secondary',
  inactive: 'secondary',
  pending: 'warning',
  approved: 'success',
  rejected: 'destructive',
  cancelled: 'secondary',
  draft: 'secondary',
  finalized: 'default',
  published: 'success',
  retired: 'secondary',
};

/** Coloured, translated badge for any status value the API returns. */
export function StatusBadge({ status }: { status: AnyStatus }) {
  const { t } = useTranslation();
  return (
    <Badge variant={VARIANT[status]} data-status={status}>
      {t(`status.${status}`)}
    </Badge>
  );
}
