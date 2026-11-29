import {
  BookOpen,
  Bug,
  CheckSquare,
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  Equal,
  type LucideIcon,
} from 'lucide-react';

import type { TaskPriority, TaskType } from '@/types/contracts';

export const TYPE_ICON: Record<TaskType, LucideIcon> = {
  task: CheckSquare,
  bug: Bug,
  story: BookOpen,
};

export const TYPE_CLASS: Record<TaskType, string> = {
  task: 'text-chart-1',
  bug: 'text-destructive',
  story: 'text-success',
};

export const PRIORITY_ICON: Record<TaskPriority, LucideIcon> = {
  low: ChevronDown,
  medium: Equal,
  high: ChevronUp,
  urgent: ChevronsUp,
};

export const PRIORITY_CLASS: Record<TaskPriority, string> = {
  low: 'text-muted-foreground',
  medium: 'text-chart-4',
  high: 'text-chart-2',
  urgent: 'text-destructive',
};
