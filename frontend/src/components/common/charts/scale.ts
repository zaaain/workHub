/** Round axis bounds and ~5 evenly spaced ticks covering [lo, hi] (always including 0). */
export function niceScale(
  lo: number,
  hi: number,
  count = 5,
): { min: number; max: number; ticks: number[] } {
  if (lo === hi) {
    hi = lo + 1;
  }
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let t = min; t <= max + step / 2; t += step) ticks.push(Math.round(t * 1e6) / 1e6);
  return { min, max, ticks };
}

/** `1250000` → `1.3M`, `-40000` → `-40K` (axis ticks only; tooltips show full values). */
export function compactNumber(v: number): string {
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 1e9) return `${sign}${+(abs / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${sign}${+(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${+(abs / 1e3).toFixed(0)}K`;
  return `${sign}${abs}`;
}
