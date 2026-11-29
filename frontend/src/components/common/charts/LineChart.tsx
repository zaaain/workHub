import { useId, useState } from 'react';

import { cn } from '@/utils/cn';

import { ChartTable } from './ChartTable';
import { niceScale } from './scale';

export interface LineChartProps {
  data: readonly { label: string; value: number }[];
  /** Accessible name; also the table caption. */
  title: string;
  formatValue: (v: number) => string;
  /** Short axis labels (e.g. `1.2M`). Defaults to formatValue. */
  formatTick?: (v: number) => string;
  height?: number;
  className?: string;
}

const W = 600;
const PAD = { top: 12, right: 12, bottom: 24, left: 52 };

/**
 * Single-series line chart (SVG, no dependencies). Handles negative values with a zero line,
 * shows a crosshair + tooltip on hover/focus, and exposes the numbers as a table.
 */
export function LineChart({
  data,
  title,
  formatValue,
  formatTick = formatValue,
  height = 220,
  className,
}: LineChartProps) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const values = data.map((d) => d.value);
  const { min, max, ticks } = niceScale(Math.min(0, ...values), Math.max(0, ...values));
  const H = height;
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (data.length <= 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const y = (v: number) => PAD.top + (1 - (v - min) / (max - min || 1)) * innerH;
  const path = data
    .map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`)
    .join('');
  const point = active === null ? null : data[active];

  return (
    <figure className={cn('grid gap-2', className)}>
      <div className="relative" dir="ltr">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full overflow-visible"
          role="img"
          aria-labelledby={`${id}-t`}
          onMouseLeave={() => {
            setActive(null);
          }}
        >
          <title id={`${id}-t`}>{title}</title>
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(t)}
                y2={y(t)}
                className={t === 0 ? 'stroke-muted-foreground/60' : 'stroke-border'}
                strokeWidth={1}
              />
              <text
                x={PAD.left - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-muted-foreground text-[11px]"
              >
                {formatTick(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            data.length <= 8 || i % Math.ceil(data.length / 8) === 0 ? (
              <text
                key={d.label}
                x={x(i)}
                y={H - 6}
                textAnchor="middle"
                className="fill-muted-foreground text-[11px]"
              >
                {d.label}
              </text>
            ) : null,
          )}
          <path
            d={path}
            fill="none"
            className="stroke-chart-1"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {point && active !== null && (
            <g>
              <line
                x1={x(active)}
                x2={x(active)}
                y1={PAD.top}
                y2={PAD.top + innerH}
                className="stroke-muted-foreground/50"
              />
              <circle
                cx={x(active)}
                cy={y(point.value)}
                r={5}
                className="fill-chart-1 stroke-card"
                strokeWidth={2}
              />
            </g>
          )}
          {/* Hit targets: one column per point, wider than the mark. */}
          {data.map((d, i) => (
            <rect
              key={d.label}
              x={x(i) - innerW / Math.max(1, data.length - 1) / 2}
              y={PAD.top}
              width={innerW / Math.max(1, data.length - 1)}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => {
                setActive(i);
              }}
            />
          ))}
        </svg>
        {point && active !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border bg-popover px-2 py-1 text-xs shadow-md"
            style={{ left: `${(x(active) / W) * 100}%` }}
          >
            <div className="text-muted-foreground">{point.label}</div>
            <div className="font-semibold tabular-nums">{formatValue(point.value)}</div>
          </div>
        )}
      </div>
      <ChartTable
        title={title}
        columns={[title]}
        rows={data.map((d) => ({ label: d.label, values: [formatValue(d.value)] }))}
      />
    </figure>
  );
}
