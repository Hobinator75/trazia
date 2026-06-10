import { describe, expect, it } from 'vitest';

import { csvCell } from '../csvCell';

describe('csvCell', () => {
  it('passes plain values through', () => {
    expect(csvCell('Berlin')).toBe('Berlin');
    expect(csvCell(42)).toBe('42');
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });

  it('quotes separators and doubles quotes', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('a;b')).toBe('"a;b"');
  });

  it('flattens newlines', () => {
    expect(csvCell('line1\nline2')).toBe('line1 line2');
    expect(csvCell('line1\r\nline2')).toBe('line1 line2');
  });

  it('neutralises spreadsheet formulas (S-8)', () => {
    expect(csvCell('=HYPERLINK("http://evil")')).toBe(`"'=HYPERLINK(""http://evil"")"`);
    expect(csvCell('=1+2')).toBe("'=1+2");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('+49 123')).toBe("'+49 123");
    expect(csvCell('-cmd|stuff')).toBe("'-cmd|stuff");
  });

  it('leaves plain (incl. negative) numbers untouched', () => {
    expect(csvCell(-12.5)).toBe('-12.5');
    expect(csvCell('-42')).toBe('-42');
  });
});
