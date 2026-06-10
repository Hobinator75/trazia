// Type/enum/domain hardening of validateSnapshot (audit S-2) and the
// timestamp revival that makes restoring a real exported file work
// (Dates are serialised to ISO strings by writeBackupFile; Drizzle's
// timestamp-mode columns need Date instances back).

import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createTestDb } from '@/db/__tests__/test-db';
import { SNAPSHOT_VERSION, type DbSnapshot } from '@/lib/export/snapshot';

import { coerceSnapshotDates, restoreFromSnapshot, validateSnapshot } from '../restore';

const minimalSnapshot = (overrides: Partial<DbSnapshot> = {}): DbSnapshot => ({
  version: SNAPSHOT_VERSION,
  exportedAt: '2026-06-01T00:00:00Z',
  locations: [],
  operators: [],
  vehicles: [],
  journeys: [],
  journeyCompanions: [],
  journeyTags: [],
  journeyPhotos: [],
  trips: [],
  tripJourneys: [],
  achievementUnlocks: [],
  ...overrides,
});

const locationRow = (over: Record<string, unknown> = {}) => ({
  id: 'loc-1',
  name: 'Loc',
  lat: 50.1,
  lng: 8.6,
  type: 'airport' as const,
  city: null,
  country: null,
  iata: null,
  icao: null,
  ibnr: null,
  unlocode: null,
  isSystemSeed: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
});

const journeyRow = (over: Record<string, unknown> = {}) => ({
  id: 'j-1',
  mode: 'flight' as const,
  fromLocationId: 'loc-1',
  toLocationId: 'loc-1',
  date: '2026-04-01',
  startTimeLocal: null,
  endTimeLocal: null,
  startTimezone: null,
  endTimezone: null,
  operatorId: null,
  vehicleId: null,
  serviceNumber: null,
  cabinClass: null,
  seatNumber: null,
  parentJourneyId: null,
  distanceKm: null,
  durationMinutes: null,
  routeType: null,
  routePointsJson: null,
  notes: null,
  rating: null,
  weather: null,
  isManualEntry: true,
  source: 'manual',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
});

describe('validateSnapshot — type/enum/domain checks (S-2)', () => {
  it('rejects a location with non-numeric lat', () => {
    const r = validateSnapshot(
      minimalSnapshot({
        locations: [locationRow({ lat: 'north' as unknown as number })],
      }),
    );
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => /locations row 0 field 'lat'/.test(e))).toBe(true);
  });

  it('rejects out-of-range coordinates', () => {
    const r = validateSnapshot(minimalSnapshot({ locations: [locationRow({ lng: 999 })] }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => /field 'lng'/.test(e))).toBe(true);
  });

  it('rejects an out-of-enum location type', () => {
    const r = validateSnapshot(
      minimalSnapshot({ locations: [locationRow({ type: 'volcano' as never })] }),
    );
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => /field 'type'/.test(e))).toBe(true);
  });

  it('rejects an out-of-enum journey mode', () => {
    const r = validateSnapshot(
      minimalSnapshot({
        locations: [locationRow()],
        journeys: [journeyRow({ mode: 'spaceship' as never })],
      }),
    );
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => /journeys row 0 field 'mode'/.test(e))).toBe(true);
  });

  it('rejects an impossible journey date', () => {
    const r = validateSnapshot(
      minimalSnapshot({
        locations: [locationRow()],
        journeys: [journeyRow({ date: '2026-13-45' })],
      }),
    );
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => /field 'date'/.test(e))).toBe(true);
  });

  it('rejects a string rating and a negative distance', () => {
    const r = validateSnapshot(
      minimalSnapshot({
        locations: [locationRow()],
        journeys: [journeyRow({ rating: 'five' as never, distanceKm: -50 })],
      }),
    );
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => /field 'rating'/.test(e))).toBe(true);
    expect(r.errors.some((e) => /field 'distanceKm'/.test(e))).toBe(true);
  });

  it('rejects a non-array operators.modes', () => {
    const r = validateSnapshot(
      minimalSnapshot({
        operators: [
          {
            id: 'op-1',
            name: 'Op',
            code: null,
            modes: 'flight' as never,
            country: null,
            logoPath: null,
            isSystemSeed: false,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      }),
    );
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => /operators row 0 field 'modes'/.test(e))).toBe(true);
  });

  it('accepts a fully valid snapshot', () => {
    const r = validateSnapshot(
      minimalSnapshot({
        locations: [locationRow()],
        journeys: [journeyRow({ distanceKm: 612.4, rating: 5, durationMinutes: 75 })],
      }),
    );
    expect(r.ok).toBe(true);
    expect(r.errors).toEqual([]);
  });
});

describe('coerceSnapshotDates — ISO-string timestamp revival', () => {
  it('converts ISO strings and epoch numbers to Dates', () => {
    const snap = minimalSnapshot({
      locations: [
        locationRow({
          createdAt: '2026-05-01T10:00:00.000Z' as unknown as Date,
          updatedAt: 1746093600000 as unknown as Date,
        }),
      ],
      achievementUnlocks: [
        {
          id: 'au-1',
          achievementId: 'first_flight',
          unlockedAt: '2026-05-02T08:30:00.000Z' as unknown as Date,
          triggeringJourneyId: null,
          createdAt: '2026-05-02T08:30:00.000Z' as unknown as Date,
          updatedAt: '2026-05-02T08:30:00.000Z' as unknown as Date,
        },
      ],
    });
    const out = coerceSnapshotDates(snap);
    expect(out.locations[0]!.createdAt).toBeInstanceOf(Date);
    expect(out.locations[0]!.updatedAt).toBeInstanceOf(Date);
    expect(out.achievementUnlocks[0]!.unlockedAt).toBeInstanceOf(Date);
    expect((out.locations[0]!.createdAt as Date).toISOString()).toBe('2026-05-01T10:00:00.000Z');
  });

  it('leaves existing Date instances untouched', () => {
    const d = new Date('2026-05-01T10:00:00.000Z');
    const out = coerceSnapshotDates(
      minimalSnapshot({ locations: [locationRow({ createdAt: d })] }),
    );
    expect(out.locations[0]!.createdAt).toBe(d);
  });
});

describe('restoreFromSnapshot — round-trip with serialized timestamps', () => {
  let handle: ReturnType<typeof createTestDb>;

  beforeEach(() => {
    handle = createTestDb();
  });

  afterEach(() => {
    handle.close();
  });

  it('restores a JSON.parse()d backup whose Dates are ISO strings', async () => {
    // Simulate exactly what writeBackupFile produces and restoreFromBackup
    // hands over: a snapshot that went through JSON.stringify/parse.
    const snapshot = JSON.parse(
      JSON.stringify(
        minimalSnapshot({
          locations: [locationRow(), locationRow({ id: 'loc-2', name: 'Loc 2' })],
          journeys: [journeyRow({ toLocationId: 'loc-2' })],
        }),
      ),
    ) as DbSnapshot;

    const result = await restoreFromSnapshot(handle.db, snapshot);
    expect(result.ok).toBe(true);

    const rows = (await handle.db.all(sql.raw('SELECT COUNT(*) AS n FROM journeys'))) as {
      n: number;
    }[];
    expect(rows[0]?.n).toBe(1);
  });
});
