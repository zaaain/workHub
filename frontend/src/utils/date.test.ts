import {
  addDays,
  addMonths,
  eachDay,
  isWeekend,
  minutesBetween,
  monthOf,
  parseISODate,
  toISODate,
} from './date';

describe('date utils', () => {
  it('round-trips local ISO dates', () => {
    expect(toISODate(parseISODate('2026-02-28'))).toBe('2026-02-28');
  });

  it('adds days and months across boundaries', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addMonths('2026-01', -2)).toBe('2025-11');
    expect(monthOf('2026-11-29')).toBe('2026-11');
  });

  it('lists days inclusively and detects weekends', () => {
    expect(eachDay('2026-11-27', '2026-11-30')).toEqual([
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
    ]);
    expect(isWeekend('2026-11-28')).toBe(true); // Saturday
    expect(isWeekend('2026-11-30')).toBe(false); // Monday
  });

  it('computes minutes worked', () => {
    expect(minutesBetween('2026-11-27T09:00:00.000Z', '2026-11-27T17:30:00.000Z')).toBe(510);
    expect(minutesBetween('2026-11-27T09:00:00.000Z', null)).toBe(0);
  });
});
