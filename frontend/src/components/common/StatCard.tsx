import { type LucideIcon } from 'lucide-react';
import { type ReactNode } from 'react';

import { cn } from '@/utils/cn';

import { Card } from './Card';
import { Skeleton } from './Skeleton';

const tones = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/20 text-warning-foreground dark:text-warning',
  destructive: 'bg-destructive/15 text-destructive',
  muted: 'bg-muted text-muted-foreground',
} as const;

export interface StatCardProps {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  hint?: ReactNode;
  tone?: keyof typeof tones;
  loading?: boolean;
  className?: string;
}

/** One KPI tile: icon, label, big value and an optional hint line. */
export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = 'primary',
  loading = false,
  className,
}: StatCardProps) {
  return (
    <Card className={cn('gap-3 px-5', className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className={cn('grid size-9 place-items-center rounded-lg', tones[tone])}>
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      {loading ? (
        <Skeleton className="h-8 w-24" />
      ) : (
        <div className="text-2xl font-semibold tracking-tight tabular-nums" dir="ltr">
          {value}
        </div>
      )}
      {hint && !loading && <p className="text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}
