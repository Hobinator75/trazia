import { describe, expect, it } from 'vitest';

import { formatFloat, formatInt } from '../formatNumber';

describe('formatInt / formatFloat', () => {
  it('formats finite numbers normally', () => {
    expect(formatInt(1234, 'en')).toBe('1,234');
    expect(formatFloat(12.5, 'en', 1)).toBe('12.5');
  });

  // Regression: a NaN/Infinity from an upstream divide-by-zero used to leak to
  // the UI as "NaN" / "∞". The formatters now return a neutral dash.
  it('returns a dash for non-finite values instead of leaking them', () => {
    expect(formatInt(NaN, 'en')).toBe('–');
    expect(formatInt(Infinity, 'en')).toBe('–');
    expect(formatFloat(NaN, 'en')).toBe('–');
    expect(formatFloat(-Infinity, 'en')).toBe('–');
  });
});
