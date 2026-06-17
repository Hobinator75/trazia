import { describe, expect, it } from 'vitest';

import { formatDate, formatDateLong } from '../format';

// Force a negative-UTC timezone. Node honors a runtime process.env.TZ change
// (it calls tzset()), and format.ts builds Dates only at call-time, so setting
// this at module top-level (before any test runs) deterministically reproduces
// the off-by-one-day bug that hit users west of UTC.
process.env.TZ = 'America/New_York';

describe('formatDate / formatDateLong (calendar-date, timezone-safe)', () => {
  it('renders the stored calendar day even in a negative UTC offset', () => {
    // A UTC-parsed Date would render 2026-01-09 in America/New_York.
    expect(formatDate('2026-01-10')).toContain('10');
    expect(formatDate('2026-01-10')).not.toContain('09');
  });

  it('formatDateLong also renders the stored calendar day', () => {
    expect(formatDateLong('2026-01-10')).toContain('10');
  });

  it('returns the raw string unchanged for unparseable input', () => {
    expect(formatDate('not-a-date')).toBe('not-a-date');
    expect(formatDateLong('')).toBe('');
  });
});
