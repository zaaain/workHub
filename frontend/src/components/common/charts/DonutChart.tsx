import { useId, useState } from 'react';

import { cn } from '@/utils/cn';

import { CHART_BGS, CHART_FILLS, ChartTable } from './ChartTable';

export interface DonutChartProps {
  data: readonly { label: string; value: number }[];
  title: string;
  formatValue: (v: number) => string;
  /** Text in the hole (e.g. the total). */
  centerLabel?: string;
  /** Slices after this many fold into "Other" (fixed colours, never cycled). */
  maxSlices?: number;
  otherLabel?: string;
  className?: string;
}

/**
 * Part-to-whole donut with a value legend (the legend carries names and amounts, so identity is
 * never colour alone). Small slices fold into "Other".
 */
export function DonutChart({
  data,
  title,
  formatValue,
  centerLabel,
  maxSlices = 5,
  otherLabel = 'Other',
  className,
}: DonutChartProps) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const sorted = [...data].filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  const slices =
    sorted.length > maxSlices + 1
      ? [
          ...sorted.slice(0, maxSlices),
          { label: otherLabel, value: sorted.slice(maxSlices).reduce((s, d) => s + d.value, 0) },
        ]
      : sorted;
  const total = slices.reduce((s, d) => s + d.value, 0);
  const R = 80;
  const r = 52;
  const starts = slices.map((_, i) =>
    slices
      .slice(0, i)
      .reduce((s, x) => s + (total ? (x.value / total) * Math.PI * 2 : 0), -Math.PI / 2),
  );
  const arcs = slices.map((d, i) => {
    const sweep = total ? (d.value / total) * Math.PI * 2 : 0;
    const a0 = starts[i] ?? -Math.PI / 2;
    const a1 = a0 + sweep;
    const large = sweep > Math.PI ? 1 : 0;
    const p = (rad: number, a: number) =>
      `${(100 + rad * Math.cos(a)).toFixed(2)},${(100 + rad * Math.sin(a)).toFixed(2)}`;
    // A full circle cannot be drawn as one arc; split it.
    const d2 =
      sweep >= Math.PI * 2 - 1e-6
        ? `M${p(R, 0)}A${R},${R} 0 1 1 ${p(R, Math.PI)}A${R},${R} 0 1 1 ${p(R, 0)}M${p(r, 0)}A${r},${r} 0 1 0 ${p(r, Math.PI)}A${r},${r} 0 1 0 ${p(r, 0)}Z`
        : `M${p(R, a0)}A${R},${R} 0 ${large} 1 ${p(R, a1)}L${p(r, a1)}A${r},${r} 0 ${large} 0 ${p(r, a0)}Z`;
    return { ...d, path: d2 };
  });

  return (
    <figure className={cn('grid items-center gap-4 sm:grid-cols-[180px_1fr]', className)}>
      <svg viewBox="0 0 200 200" className="mx-auto w-44" role="img" aria-labelledby={`${id}-t`}>
        <title id={`${id}-t`}>{title}</title>
        {total === 0 && (
          <circle
            cx={100}
            cy={100}
            r={(R + r) / 2}
            className="fill-none stroke-muted"
            strokeWidth={R - r}
          />
        )}
        {arcs.map((a, i) => (
          <path
            key={a.label}
            d={a.path}
            className={cn(CHART_FILLS[i % CHART_FILLS.length], 'stroke-card transition-opacity')}
            strokeWidth={2}
            opacity={active === null || active === i ? 1 : 0.4}
            fillRule="evenodd"
            onMouseEnter={() => {
              setActive(i);
            }}
            onMouseLeave={() => {
              setActive(null);
            }}
          />
        ))}
        {centerLabel && (
          <text
            x={100}
            y={100}
            dy="0.35em"
            textAnchor="middle"
            className="fill-foreground text-[13px] font-semibold"
          >
            {centerLabel}
          </text>
        )}
      </svg>
      <ul className="grid gap-1.5 text-sm">
        {arcs.map((a, i) => (
          <li
            key={a.label}
            className={cn('flex items-center gap-2 rounded px-1', active === i && 'bg-muted')}
            onMouseEnter={() => {
              setActive(i);
            }}
            onMouseLeave={() => {
              setActive(null);
            }}
          >
            <span
              className={cn('size-2.5 shrink-0 rounded-sm', CHART_BGS[i % CHART_BGS.length])}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate">{a.label}</span>
            <span className="text-muted-foreground tabular-nums" dir="ltr">
              {formatValue(a.value)}
            </span>
            <span className="w-10 text-end text-xs text-muted-foreground tabular-nums">
              {total ? Math.round((a.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
      <ChartTable
        title={title}
        columns={[title]}
        rows={arcs.map((a) => ({ label: a.label, values: [formatValue(a.value)] }))}
      />
    </figure>
  );
}
