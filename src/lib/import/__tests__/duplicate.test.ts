import { describe, expect, it } from 'vitest';

import { findFlightDuplicate, isSameFlight, type ExistingFlight } from '../duplicate';

const flight = (over: Partial<ExistingFlight>): ExistingFlight => ({
  id: 'j1',
  mode: 'flight',
  date: '2026-08-14',
  fromLocationId: 'loc-yul',
  toLocationId: 'loc-fra',
  serviceNumber: '834',
  operatorId: 'op-ac',
  ...over,
});

describe('isSameFlight', () => {
  it('matches same date + same flight number (ignoring carrier prefix/zeros)', () => {
    const existing = flight({ serviceNumber: 'AC0834' });
    expect(isSameFlight(existing, { date: '2026-08-14', serviceNumber: '834' })).toBe(true);
  });

  it('matches same date + same route even without a flight number', () => {
    expect(
      isSameFlight(flight({ serviceNumber: null }), {
        date: '2026-08-14',
        fromLocationId: 'loc-yul',
        toLocationId: 'loc-fra',
      }),
    ).toBe(true);
  });

  it('does not match a different date', () => {
    expect(
      isSameFlight(flight({}), { date: '2026-08-15', serviceNumber: '834' }),
    ).toBe(false);
  });

  it('does not match a different route and different number', () => {
    expect(
      isSameFlight(flight({}), {
        date: '2026-08-14',
        fromLocationId: 'loc-cdg',
        toLocationId: 'loc-ams',
        serviceNumber: '999',
      }),
    ).toBe(false);
  });

  it('ignores non-flight journeys', () => {
    expect(
      isSameFlight(flight({ mode: 'train' }), { date: '2026-08-14', serviceNumber: '834' }),
    ).toBe(false);
  });
});

describe('findFlightDuplicate', () => {
  it('finds the first matching journey or returns undefined', () => {
    const list = [flight({ id: 'a', date: '2026-01-01' }), flight({ id: 'b' })];
    expect(findFlightDuplicate(list, { date: '2026-08-14', serviceNumber: '834' })?.id).toBe('b');
    expect(findFlightDuplicate(list, { date: '2030-01-01', serviceNumber: '111' })).toBeUndefined();
  });
});
