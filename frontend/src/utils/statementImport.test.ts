import { parseAmount, parseCsv, parseDate, parseStatement } from './statementImport';

describe('statement import', () => {
  it('reads common date formats and rejects impossible dates', () => {
    expect(parseDate('2026-06-11')).toBe('2026-06-11');
    expect(parseDate('11/06/2026')).toBe('2026-06-11');
    expect(parseDate('11-Jun-2026')).toBe('2026-06-11');
    expect(parseDate('11 June 2026')).toBe('2026-06-11');
    expect(parseDate(46184)).toBe('2026-06-11');
    expect(parseDate(new Date(2026, 5, 11))).toBe('2026-06-11');
    expect(parseDate('31/02/2026')).toBeNull();
    expect(parseDate('yesterday')).toBeNull();
  });

  it('reads amounts with separators and currency', () => {
    expect(parseAmount('1,250.50')).toBe(1250.5);
    expect(parseAmount('PKR 3,000')).toBe(3000);
    expect(parseAmount('')).toBe(0);
    expect(parseAmount('-')).toBe(0);
    expect(parseAmount('-50')).toBeNull();
    expect(parseAmount('12abc')).toBeNull();
  });

  it('skips the header and blank lines, and reports bad rows with their line', () => {
    const { rows, issues } = parseStatement(
      [
        ['Date', 'Narration', 'DR', 'CR', 'Balance'],
        ['01/06/2026', 'Opening deposit', '50,000', '', '50000'],
        ['', '', '', '', ''],
        ['02/06/2026', 'Office rent', '', '20000', '30000'],
        ['03/06/2026', 'Both sides', '10', '10', ''],
        ['bad date', 'x', '1', '', ''],
        ['01/01/2099', 'Future', '1', '', ''],
      ],
      '2026-11-29',
    );
    expect(rows).toEqual([
      { date: '2026-06-01', narration: 'Opening deposit', debit: 50000, credit: 0 },
      { date: '2026-06-02', narration: 'Office rent', debit: 0, credit: 20000 },
    ]);
    expect(issues).toEqual([
      { line: 5, message: 'both' },
      { line: 6, message: 'date' },
      { line: 7, message: 'future' },
    ]);
  });

  it('parses quoted CSV', () => {
    expect(parseCsv('a,"b, c","say ""hi"""\r\n1,2,3\n')).toEqual([
      ['a', 'b, c', 'say "hi"'],
      ['1', '2', '3'],
    ]);
  });
});
