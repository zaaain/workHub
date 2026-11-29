import type { TaskStatus } from '@/types/contracts';

interface BoardItem {
  id: string;
  projectId: string;
  status: TaskStatus;
  order: number;
}

/**
 * Move one task to `index` of the `status` column of its project and renumber the columns it
 * left and entered (orders 0..n-1). Same rule as the API, so the board can update before the
 * server answers. Returns a new array; the input is not changed.
 */
export function moveInBoard<T extends BoardItem>(
  tasks: readonly T[],
  id: string,
  status: TaskStatus,
  index: number,
): T[] {
  const moving = tasks.find((t) => t.id === id);
  if (!moving) return [...tasks];
  const sameColumn = (t: T, s: TaskStatus) =>
    t.projectId === moving.projectId && t.status === s && t.id !== id;
  const left = tasks.filter((t) => sameColumn(t, moving.status)).sort((a, b) => a.order - b.order);
  const entered =
    status === moving.status
      ? left
      : tasks.filter((t) => sameColumn(t, status)).sort((a, b) => a.order - b.order);
  const moved = { ...moving, status };
  const target = [...entered];
  target.splice(Math.max(0, Math.min(index, target.length)), 0, moved);

  const orders = new Map<string, number>();
  left.forEach((t, i) => orders.set(t.id, i));
  target.forEach((t, i) => orders.set(t.id, i));
  return tasks.map((t) => {
    if (t.id === id) return { ...moved, order: orders.get(id) ?? 0 };
    const order = orders.get(t.id);
    return order === undefined || order === t.order ? t : { ...t, order };
  });
}

/** Tasks of one column, in board order. */
export function column<T extends BoardItem>(tasks: readonly T[], status: TaskStatus): T[] {
  return tasks.filter((t) => t.status === status).sort((a, b) => a.order - b.order);
}
