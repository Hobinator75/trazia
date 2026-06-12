import { describe, expect, it } from 'vitest';

import { formatFlightLabel, parseBcbp, resolveFlightDate } from '../bcbp';

// --- independent BCBP builder (mirrors Resolution 792) so the tests don't
// share the parser's offset arithmetic ---------------------------------------

const padRight = (s: string, len: number): string => (s + ' '.repeat(len)).substring(0, len);
const padNum = (n: number, len: number): string => String(n).padStart(len, '0');

interface LegInput {
  pnr?: string;
  from: string;
  to: string;
  carrier: string;
  flight: string;
  julian: number;
  compartment?: string;
  seat?: string;
  conditional?: string; // raw conditional-block payload appended after the leg
}

const segment = (leg: LegInput): string => {
  const cond = leg.conditional ?? '';
  const condSize = cond.length.toString(16).toUpperCase().padStart(2, '0');
  return (
    padRight(leg.pnr ?? 'ABC123', 7) +
    padRight(leg.from, 3) +
    padRight(leg.to, 3) +
    padRight(leg.carrier, 3) +
    padRight(leg.flight, 5) +
    padNum(leg.julian, 3) +
    padRight(leg.compartment ?? 'Y', 1) +
    padRight(leg.seat ?? '', 4) +
    padRight('0001', 5) + // check-in sequence
    '0' + // passenger status
    condSize +
    cond
  );
};

const buildBcbp = (name: string, legs: LegInput[]): string =>
  `M${legs.length}${padRight(name, 20)}E${legs.map(segment).join('')}`;

describe('parseBcbp — official IATA example', () => {
  // The canonical example from IATA Resolution 792.
  const RAW = 'M1DESMARAIS/LUC       EABC123 YULFRAAC 0834 226F001A0025 100';

  it('extracts the itinerary fields', () => {
    const result = parseBcbp(RAW);
    expect(result.ok).toBe(true);
    expect(result.legs).toHaveLength(1);
    expect(result.legs[0]).toEqual({
      from: 'YUL',
      to: 'FRA',
      carrier: 'AC',
      flightNumber: '834',
      dayOfYear: 226,
      seat: '1A',
      compartment: 'F',
    });
  });

  it('never leaks passenger name or PNR', () => {
    const result = parseBcbp(RAW);
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain('DESMARAIS');
    expect(serialized).not.toContain('ABC123');
    expect(result.legs[0]).not.toHaveProperty('name');
    expect(result.legs[0]).not.toHaveProperty('pnr');
  });
});

describe('parseBcbp — single leg variations', () => {
  it('parses a Lufthansa long-haul (M1)', () => {
    const raw = buildBcbp('MUELLER/ANNA', [
      { from: 'FRA', to: 'JFK', carrier: 'LH', flight: '0400', julian: 100, compartment: 'C', seat: '002A' },
    ]);
    const { ok, legs } = parseBcbp(raw);
    expect(ok).toBe(true);
    expect(legs[0]).toMatchObject({ from: 'FRA', to: 'JFK', carrier: 'LH', flightNumber: '400', seat: '2A' });
  });

  it('handles a Ryanair pass (carrier FR, 4-digit flight)', () => {
    const raw = buildBcbp('OBRIEN/SEAN', [
      { from: 'STN', to: 'DUB', carrier: 'FR', flight: '8001', julian: 5 },
    ]);
    expect(parseBcbp(raw).legs[0]).toMatchObject({ carrier: 'FR', flightNumber: '8001', from: 'STN', to: 'DUB' });
  });

  it('handles an easyJet pass (alphanumeric carrier U2)', () => {
    const raw = buildBcbp('SMITH/JOHN', [
      { from: 'LGW', to: 'BCN', carrier: 'U2', flight: '08043', julian: 250 },
    ]);
    expect(parseBcbp(raw).legs[0]).toMatchObject({ carrier: 'U2', flightNumber: '8043' });
  });

  it('normalizes leading zeros in flight number and seat row', () => {
    const raw = buildBcbp('X/Y', [
      { from: 'CDG', to: 'AMS', carrier: 'AF', flight: '00012', julian: 1, seat: '012C' },
    ]);
    expect(parseBcbp(raw).legs[0]).toMatchObject({ flightNumber: '12', seat: '12C' });
  });

  it('omits seat/compartment when blank', () => {
    const raw = buildBcbp('X/Y', [
      { from: 'CDG', to: 'AMS', carrier: 'AF', flight: '1234', julian: 1, compartment: ' ', seat: '' },
    ]);
    const leg = parseBcbp(raw).legs[0];
    expect(leg).not.toHaveProperty('seat');
    expect(leg).not.toHaveProperty('compartment');
  });
});

describe('parseBcbp — multi leg', () => {
  it('parses both legs of an M2 pass with conditional blocks', () => {
    const raw = buildBcbp('MUELLER/ANNA', [
      { from: 'TXL', to: 'MUC', carrier: 'LH', flight: '2003', julian: 100, conditional: 'SOMEDATA>123' },
      { from: 'MUC', to: 'SIN', carrier: 'LH', flight: '0790', julian: 100, conditional: 'OTHER' },
    ]);
    const { ok, legs } = parseBcbp(raw);
    expect(ok).toBe(true);
    expect(legs).toHaveLength(2);
    expect(legs[0]).toMatchObject({ from: 'TXL', to: 'MUC', flightNumber: '2003' });
    expect(legs[1]).toMatchObject({ from: 'MUC', to: 'SIN', flightNumber: '790' });
  });

  it('returns the legs it can read when a later conditional block is truncated', () => {
    const full = buildBcbp('MUELLER/ANNA', [
      { from: 'TXL', to: 'MUC', carrier: 'LH', flight: '2003', julian: 100, conditional: 'AAAA' },
      { from: 'MUC', to: 'SIN', carrier: 'LH', flight: '0790', julian: 100, conditional: 'BBBB' },
    ]);
    // Cut into the second leg's mandatory block.
    const truncated = full.substring(0, full.length - 30);
    const { ok, legs } = parseBcbp(truncated);
    expect(ok).toBe(true);
    expect(legs).toHaveLength(1);
    expect(legs[0]).toMatchObject({ from: 'TXL', to: 'MUC' });
  });
});

describe('parseBcbp — robustness', () => {
  it.each([
    ['empty string', ''],
    ['not a boarding pass', 'HELLO WORLD this is not a pass at all, just text padding.'],
    ['too short', 'M1DESMARAIS/LUC'],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ['non-string', 123 as any],
  ])('returns ok:false for %s', (_label, input) => {
    const result = parseBcbp(input as string);
    expect(result.ok).toBe(false);
    expect(result.legs).toHaveLength(0);
    expect(result.error).toBeTruthy();
  });

  it('rejects an invalid leg count', () => {
    const raw = buildBcbp('X/Y', [{ from: 'AAA', to: 'BBB', carrier: 'XX', flight: '1', julian: 1 }]);
    const broken = `MX${raw.substring(2)}`; // leg count 'X'
    expect(parseBcbp(broken).ok).toBe(false);
  });

  it('rejects when route fields are not IATA codes', () => {
    const raw = buildBcbp('X/Y', [{ from: '12', to: 'B', carrier: 'XX', flight: '1', julian: 1 }]);
    expect(parseBcbp(raw).ok).toBe(false);
  });
});

describe('formatFlightLabel', () => {
  it('joins carrier and flight number', () => {
    expect(formatFlightLabel({ carrier: 'AC', flightNumber: '834' })).toBe('AC834');
  });
});

describe('resolveFlightDate — year heuristic', () => {
  it('resolves day 226 to mid-August in the current year', () => {
    const today = new Date(Date.UTC(2026, 5, 1)); // 2026-06-01
    expect(resolveFlightDate(226, { today })).toBe('2026-08-14');
  });

  it('picks the previous year just after New Year (day 365 on Jan 2)', () => {
    const today = new Date(Date.UTC(2026, 0, 2));
    expect(resolveFlightDate(365, { today })).toBe('2025-12-31');
  });

  it('picks the next year just before New Year (day 1 on Dec 30)', () => {
    const today = new Date(Date.UTC(2025, 11, 30));
    expect(resolveFlightDate(1, { today })).toBe('2026-01-01');
  });

  it('handles a leap day (366 only valid in a leap year)', () => {
    const today = new Date(Date.UTC(2024, 5, 1)); // 2024 is a leap year
    expect(resolveFlightDate(366, { today })).toBe('2024-12-31');
  });

  it('lets a pkpass anchor year win over the heuristic', () => {
    const today = new Date(Date.UTC(2026, 5, 1));
    expect(resolveFlightDate(226, { today, anchorYear: 2023 })).toBe('2023-08-14');
  });

  it.each([0, 367, Number.NaN])('returns null for invalid day-of-year %s', (doy) => {
    expect(resolveFlightDate(doy, { today: new Date(Date.UTC(2026, 0, 1)) })).toBeNull();
  });
});
