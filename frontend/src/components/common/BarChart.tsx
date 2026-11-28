import { cn } from '@/utils/cn';

const colors = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
  muted: 'bg-muted-foreground/40',
} as const;

export interface BarSeries {
  key: string;
  label: string;
  color: keyof typeof colors;
}

export interface BarChartProps {
  /** One entry per bar; `values[series.key]` is stacked bottom-up in series order. */
  data: readonly { label: string; values: Record<string, number> }[];
  series: readonly BarSeries[];
  /** Accessible summary of what the chart shows. */
  title: string;
  formatValue?: (value: number) => string;
  height?: number;
  className?: string;
}

/**
 * Small dependency-free stacked bar chart. Screen readers get the same numbers as a table.
 */
export function BarChart({
  data,
  series,
  title,
  formatValue = String,
  height = 160,
  className,
}: BarChartProps) {
  const totals = data.map((d) => series.reduce((s, x) => s + (d.values[x.key] ?? 0), 0));
  const max = Math.max(1, ...totals);

  return (
    <figure className={cn('grid gap-3', className)}>
      <div
        className="flex items-end gap-2 border-b pb-px sm:gap-3"
        style={{ height }}
        aria-hidden
        dir="ltr"
      >
        {data.map((d, i) => (
          <div key={d.label} className="group relative flex h-full flex-1 flex-col justify-end">
            <div
              className="flex w-full flex-col-reverse overflow-hidden rounded-t-md"
              style={{ height: `${((totals[i] ?? 0) / max) * 100}%` }}
            >
              {series.map((s) => {
                const v = d.values[s.key] ?? 0;
                if (!v) return null;
                return (
                  <div
                    key={s.key}
                    className={cn('w-full', colors[s.color])}
                    style={{ height: `${(v / Math.max(1, totals[i] ?? 0)) * 100}%` }}
                  />
                );
              })}
            </div>
            <span className="pointer-events-none absolute -top-6 left-1/2 z-10 hidden -translate-x-1/2 rounded bg-foreground px-1.5 py-0.5 text-xs whitespace-nowrap text-background group-hover:block">
              {formatValue(totals[i] ?? 0)}
            </span>
          </div>
        ))}
      </div>
      <div className="flex gap-2 sm:gap-3" aria-hidden dir="ltr">
        {data.map((d) => (
          <span key={d.label} className="flex-1 truncate text-center text-xs text-muted-foreground">
            {d.label}
          </span>
        ))}
      </div>
      {series.length > 1 && (
        <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className={cn('size-2.5 rounded-sm', colors[s.color])} aria-hidden />
              {s.label}
            </span>
          ))}
        </figcaption>
      )}
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">—</th>
            {series.map((s) => (
              <th key={s.key} scope="col">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              {series.map((s) => (
                <td key={s.key}>{formatValue(d.values[s.key] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
