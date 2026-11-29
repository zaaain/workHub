/*
 * Parse a bank/cash statement (rows from Excel or CSV) into voucher rows:
 *   A: date · B: narration · C: debit (money in) · D: credit (money out) · E: balance (ignored)
 * The first row may be a header. Dates: Excel dates, 2026-06-11, 11/06/2026, 11-Jun-2026.
 */

export interface StatementRow {
  date: string;
  narration: string;
  debit: number;
  credit: number;
}

export interface StatementIssue {
  /** 1-based line in the file. */
  line: number;
  message: 'date' | 'amount' | 'both' | 'future';
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n: number) => String(n).padStart(2, '0');

function validYmd(y: number, m: number, d: number): string | null {
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function parseDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return validYmd(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  if (typeof value === 'number' && value > 20000 && value < 80000) {
    // Excel serial date (days since 1899-12-30).
    const d = new Date(Date.UTC(1899, 11, 30) + value * 86400000);
    return validYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  if (typeof value !== 'string') return null;
  const s = value.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(s);
  if (m) return validYmd(Number(m[3]), Number(m[2]), Number(m[1]));
  m = /^(\d{1,2})[-\s]([A-Za-z]{3})[A-Za-z]*[-\s](\d{4})$/.exec(s);
  if (m) {
    const month = MONTHS.indexOf((m[2] ?? '').toLowerCase()) + 1;
    return month ? validYmd(Number(m[3]), month, Number(m[1])) : null;
  }
  return null;
}

export function parseAmount(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number')
    return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) / 100 : null;
  if (typeof value !== 'string') return null;
  const s = value.replace(/[,\s]|PKR|Rs\.?/gi, '');
  if (s === '' || s === '-') return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Number(s);
}

function textOf(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

export function parseStatement(
  rows: readonly (readonly unknown[])[],
  today: string,
): { rows: StatementRow[]; issues: StatementIssue[] } {
  const out: StatementRow[] = [];
  const issues: StatementIssue[] = [];
  rows.forEach((cells, i) => {
    const line = i + 1;
    if (
      cells.every(
        (c) => c === null || c === undefined || (typeof c === 'string' && c.trim() === ''),
      )
    )
      return;
    const date = parseDate(cells[0]);
    // Skip a header row.
    if (i === 0 && !date) return;
    const debit = parseAmount(cells[2]);
    const credit = parseAmount(cells[3]);
    if (!date) issues.push({ line, message: 'date' });
    else if (date > today) issues.push({ line, message: 'future' });
    else if (debit === null || credit === null) issues.push({ line, message: 'amount' });
    else if (debit > 0 === credit > 0) issues.push({ line, message: 'both' });
    else
      out.push({
        date,
        narration: textOf(cells[1]).trim().slice(0, 300),
        debit,
        credit,
      });
  });
  return { rows: out, issues };
}

/** Minimal RFC 4180 CSV reader (quotes, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src.charAt(i);
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
