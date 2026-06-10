// Hardening added for 1.1.4 (audit B-13, B-14, S-9): calendar-valid dates,
// sane distance bounds, capped tag/companion arrays — plus the shared
// ISO-date helper itself.

import { describe, expect, it } from 'vitest';

import { isValidIsoDateString } from '@/lib/dates/isoDate';

import { flightFormSchema, MAX_DISTANCE_KM, otherFormSchema } from '../journeySchemas';

describe('isValidIsoDateString', () => {
  it('accepts real calendar dates', () => {
    expect(isValidIsoDateString('2026-04-15')).toBe(true);
    expect(isValidIsoDateString('2024-02-29')).toBe(true); // leap year
    expect(isValidIsoDateString('2026-12-31')).toBe(true);
  });

  it('rejects impossible calendar dates', () => {
    expect(isValidIsoDateString('2026-13-45')).toBe(false);
    expect(isValidIsoDateString('2026-00-10')).toBe(false);
    expect(isValidIsoDateString('2026-02-30')).toBe(false);
    expect(isValidIsoDateString('2025-02-29')).toBe(false); // not a leap year
  });

  it('rejects wrong shapes', () => {
    expect(isValidIsoDateString('15.04.2026')).toBe(false);
    expect(isValidIsoDateString('2026-4-15')).toBe(false);
    expect(isValidIsoDateString('')).toBe(false);
  });
});

describe('journey schemas — calendar-valid dates (B-13)', () => {
  const flight = {
    fromLocationId: 'loc-fra',
    toLocationId: 'loc-jfk',
    companions: [],
    tags: [],
  };

  it('rejects shape-valid but impossible dates', () => {
    expect(flightFormSchema.safeParse({ ...flight, date: '2026-13-45' }).success).toBe(false);
    expect(flightFormSchema.safeParse({ ...flight, date: '2026-02-30' }).success).toBe(false);
  });

  it('still accepts real dates', () => {
    expect(flightFormSchema.safeParse({ ...flight, date: '2026-04-15' }).success).toBe(true);
  });
});

describe('otherFormSchema — distance bounds (B-14)', () => {
  const valid = {
    submode: 'walk' as const,
    fromText: 'Home',
    toText: 'Park',
    date: '2026-04-15',
    tags: [],
  };

  it('rejects negative distances', () => {
    expect(otherFormSchema.safeParse({ ...valid, distanceKm: '-5' }).success).toBe(false);
  });

  it('rejects absurd distances', () => {
    expect(
      otherFormSchema.safeParse({ ...valid, distanceKm: String(MAX_DISTANCE_KM + 1) }).success,
    ).toBe(false);
  });

  it('accepts sane distances incl. comma decimals', () => {
    expect(otherFormSchema.safeParse({ ...valid, distanceKm: '12,5' }).success).toBe(true);
    expect(otherFormSchema.safeParse({ ...valid, distanceKm: '0' }).success).toBe(true);
    expect(
      otherFormSchema.safeParse({ ...valid, distanceKm: String(MAX_DISTANCE_KM) }).success,
    ).toBe(true);
  });

  it('allows circular routes (from === to is a feature for walks/bikes)', () => {
    expect(
      otherFormSchema.safeParse({ ...valid, fromText: 'Parkplatz', toText: 'Parkplatz' }).success,
    ).toBe(true);
  });
});

describe('journey schemas — capped arrays (S-9)', () => {
  const flight = {
    fromLocationId: 'loc-fra',
    toLocationId: 'loc-jfk',
    date: '2026-04-15',
    companions: [],
  };

  it('accepts up to 50 tags', () => {
    const tags = Array.from({ length: 50 }, (_, i) => `tag-${i}`);
    expect(flightFormSchema.safeParse({ ...flight, tags }).success).toBe(true);
  });

  it('rejects more than 50 tags', () => {
    const tags = Array.from({ length: 51 }, (_, i) => `tag-${i}`);
    expect(flightFormSchema.safeParse({ ...flight, tags }).success).toBe(false);
  });

  it('rejects over-long single tags', () => {
    expect(flightFormSchema.safeParse({ ...flight, tags: ['a'.repeat(65)] }).success).toBe(false);
  });
});
