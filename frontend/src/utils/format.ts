import { parseISODate } from './date';

/** Display formatters. Numbers stay in Latin digits in every locale (matches the API). */

const number = new Intl.NumberFormat('en-US');

/** `21000` → `PKR 21,000` (same output in every browser and locale). */
export function formatMoney(amount: number): string {
  return `PKR ${number.format(Math.round(amount))}`;
}

export function formatNumber(value: number): string {
  return number.format(value);
}

/** `2026-11-29` → `29 Nov 2026`. */
export function formatDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** `2026-11-29` → `Mon 29`. */
export function formatDayShort(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' });
}

/** `2026-11` → `Nov 2026`. */
export function formatPeriod(period: string): string {
  return parseISODate(`${period}-01`).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
  });
}

/** ISO date-time → local `09:05`. */
export function formatTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** 485 → `8h 05m`. */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}
