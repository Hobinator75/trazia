import { describe, expect, it } from 'vitest';

import {
  computeOnThisDayNotifications,
  ON_THIS_DAY_MAX,
  type OnThisDayJourney,
  type OnThisDayStrings,
} from '../onThisDay';

// Fixed "today": 2026-06-09, noon local.
const NOW = new Date(2026, 5, 9, 12, 0, 0);

// German-style strings mirroring the i18n plural rule, so the singular/plural
// boundary (1 → "Jahr", ≥2 → "Jahren") is exercised by the assertions.
const de: OnThisDayStrings = {
  title: 'An diesem Tag',
  entryLine: (n, dest) => `Vor ${n} ${n === 1 ? 'Jahr' : 'Jahren'}: ${dest}`,
};

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}
function addDays(base: Date, days: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
}

describe('computeOnThisDayNotifications', () => {
  it('labels a one-year-old trip as "Vor 1 Jahr"', () => {
    const journeys: OnThisDayJourney[] = [{ id: 'j1', date: '2025-06-20', destination: 'Lissabon' }];
    const out = computeOnThisDayNotifications(journeys, NOW, 45, de);
    expect(out).toHaveLength(1);
    expect(out[0]?.entries[0]?.yearsAgo).toBe(1);
    expect(out[0]?.title).toBe('An diesem Tag');
    expect(out[0]?.body).toBe('Vor 1 Jahr: Lissabon');
  });

  it('labels a two-year-old trip as "Vor 2 Jahren"', () => {
    const out = computeOnThisDayNotifications(
      [{ id: 'j1', date: '2024-06-20', destination: 'Lissabon' }],
      NOW,
      45,
      de,
    );
    expect(out).toHaveLength(1);
    expect(out[0]?.body).toBe('Vor 2 Jahren: Lissabon');
  });

  it('includes an anniversary 40 days out when windowDays is 45', () => {
    // 2026-07-19 is exactly 40 days after 2026-06-09.
    const out = computeOnThisDayNotifications(
      [{ id: 'j1', date: '2020-07-19', destination: 'Porto' }],
      NOW,
      45,
      de,
    );
    expect(out).toHaveLength(1);
    expect(out[0]?.dateKey).toBe('2026-07-19');
  });

  it('excludes an anniversary 40 days out when windowDays is 14', () => {
    const out = computeOnThisDayNotifications(
      [{ id: 'j1', date: '2020-07-19', destination: 'Porto' }],
      NOW,
      14,
      de,
    );
    expect(out).toHaveLength(0);
  });

  it('merges two trips that share an anniversary day into one notification', () => {
    const journeys: OnThisDayJourney[] = [
      { id: 'j1', date: '2025-06-20', destination: 'Lissabon' },
      { id: 'j2', date: '2023-06-20', destination: 'Porto' },
    ];
    const out = computeOnThisDayNotifications(journeys, NOW, 45, de);
    expect(out).toHaveLength(1);
    expect(out[0]?.entries).toHaveLength(2);
    expect(out[0]?.body).toBe('Vor 1 Jahr: Lissabon\nVor 3 Jahren: Porto');
  });

  it('does not schedule a trip less than a year old', () => {
    // Anniversary is in-window (11 days out) but the trip is from this year,
    // so yearsAgo is 0 → no throwback yet.
    const out = computeOnThisDayNotifications(
      [{ id: 'j1', date: '2026-06-20', destination: 'Madrid' }],
      NOW,
      45,
      de,
    );
    expect(out).toHaveLength(0);
  });

  it('caps the number of scheduled notifications at ON_THIS_DAY_MAX', () => {
    const journeys: OnThisDayJourney[] = [];
    for (let i = 1; i <= 35; i++) {
      const anniv = addDays(NOW, i); // distinct day, all within the next ~5 weeks
      journeys.push({
        id: `j${i}`,
        date: `2025-${pad(anniv.getMonth() + 1)}-${pad(anniv.getDate())}`, // 1 year ago
        destination: `City ${i}`,
      });
    }
    const out = computeOnThisDayNotifications(journeys, NOW, 400, de);
    expect(journeys.length).toBeGreaterThan(ON_THIS_DAY_MAX);
    expect(out).toHaveLength(ON_THIS_DAY_MAX);
  });
});
