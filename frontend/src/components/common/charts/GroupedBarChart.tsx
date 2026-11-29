import { useId, useState } from 'react';

import { cn } from '@/utils/cn';

import { CHART_BGS, CHART_FILLS, ChartTable } from './ChartTable';
import { niceScale } from './scale';

export interface GroupedBarChartProps {
  data: readonly { label: string; values: readonly number[] }[];
  /** Series names, in fixed colour order (slot 1, 2, …). */
  series: readonly string[];
  title: string;
  formatValue: (v: number) => string;
  formatTick?: (v: number) => string;
  height?: number;
  className?: string;
}

const W = 600;
const PAD = { top: 12, right: 8, bottom: 24, left: 52 };

/**
 * Side-by-side bars per category (SVG). Negative values grow down from a zero line.
 * Hover/focus a group for a tooltip; legend always shown for 2+ series; table for screen readers.
 */
export function GroupedBarChart({
  data,
  series,
  title,
  formatValue,
  formatTick = formatValue,
  height = 240,
  className,
}: GroupedBarChartProps) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const all = data.flatMap((d) => d.values);
  const { min, max, ticks } = niceScale(Math.min(0, ...all), Math.max(0, ...all));
  const H = height;
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const band = innerW / Math.max(1, data.length);
  const gap = 2;
  const barW = Math.max(3, (band * 0.7 - gap * (series.length - 1)) / series.length);
  const y = (v: number) => PAD.top + (1 - (v - min) / (max - min || 1)) * innerH;
  const zero = y(0);
  const group = active === null ? null : data[active];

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
          {data.map((d, i) => {
            const x0 =
              PAD.left + i * band + (band - (barW * series.length + gap * (series.length - 1))) / 2;
            return (
              <g key={d.label} opacity={active === null || active === i ? 1 : 0.45}>
                {d.values.map((v, s) => {
                  const top = Math.min(y(v), zero);
                  const h = Math.max(v === 0 ? 0 : 1, Math.abs(y(v) - zero));
                  return (
                    <rect
                      key={series[s] ?? s}
                      x={x0 + s * (barW + gap)}
                      y={top}
                      width={barW}
                      height={h}
                      rx={Math.min(3, barW / 2)}
                      className={CHART_FILLS[s % CHART_FILLS.length]}
                    />
                  );
                })}
                {(data.length <= 12 || i % 2 === 0) && (
                  <text
                    x={PAD.left + i * band + band / 2}
                    y={H - 6}
                    textAnchor="middle"
                    className="fill-muted-foreground text-[11px]"
                  >
                    {d.label}
                  </text>
                )}
                <rect
                  x={PAD.left + i * band}
                  y={PAD.top}
                  width={band}
                  height={innerH}
                  fill="transparent"
                  onMouseEnter={() => {
                    setActive(i);
                  }}
                />
              </g>
            );
          })}
        </svg>
        {group && active !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border bg-popover px-2 py-1 text-xs shadow-md"
            style={{ left: `${((PAD.left + active * band + band / 2) / W) * 100}%` }}
          >
            <div className="mb-0.5 text-muted-foreground">{group.label}</div>
            {series.map((name, s) => (
              <div key={name} className="flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className={cn('size-2 rounded-sm', CHART_BGS[s % CHART_BGS.length])}
                  aria-hidden
                />
                {name}:{' '}
                <span className="font-semibold tabular-nums">
                  {formatValue(group.values[s] ?? 0)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      {series.length > 1 && (
        <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {series.map((name, s) => (
            <span key={name} className="inline-flex items-center gap-1.5">
              <span
                className={cn('size-2.5 rounded-sm', CHART_BGS[s % CHART_BGS.length])}
                aria-hidden
              />
              {name}
            </span>
          ))}
        </figcaption>
      )}
      <ChartTable
        title={title}
        columns={series}
        rows={data.map((d) => ({ label: d.label, values: d.values.map(formatValue) }))}
      />
    </figure>
  );
}
