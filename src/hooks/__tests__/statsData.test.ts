import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { DrizzleDb } from '@/db/types';
import { achievementUnlocks, locations, operators } from '@/db/schema';

// The journeys query lives behind the repository; mock it so we can drive
// both the happy path and the rejection path without a real database.
vi.mock('@/db/repositories/journey.repository', () => ({
  listJourneysWithRefs: vi.fn(),
}));

import { listJourneysWithRefs } from '@/db/repositories/journey.repository';

import { loadStatsSnapshot } from '../statsData';

const mockedListJourneys = vi.mocked(listJourneysWithRefs);

interface FakeRows {
  locations?: { id: string; country: string | null }[];
  operators?: { id: string; name: string }[];
  unlocks?: { achievementId: string; unlockedAt: Date | null; triggeringJourneyId: string | null }[];
}

// Minimal stand-in for the Drizzle db: select().from(table) resolves to the
// configured rows for that table, or rejects when `rejectSelectFor` matches.
function fakeDb(rows: FakeRows, opts: { rejectSelectFor?: unknown } = {}): DrizzleDb {
  return {
    select: () => ({
      from: (table: unknown) => {
        if (opts.rejectSelectFor && table === opts.rejectSelectFor) {
          return Promise.reject(new Error('select boom'));
        }
        if (table === locations) return Promise.resolve(rows.locations ?? []);
        if (table === operators) return Promise.resolve(rows.operators ?? []);
        if (table === achievementUnlocks) return Promise.resolve(rows.unlocks ?? []);
        return Promise.resolve([]);
      },
    }),
  } as unknown as DrizzleDb;
}

describe('loadStatsSnapshot', () => {
  beforeEach(() => {
    mockedListJourneys.mockReset();
  });

  it('assembles journeys, refs and unlock maps from the data sources', async () => {
    mockedListJourneys.mockResolvedValue([{ id: 'j1' }] as never);

    const snap = await loadStatsSnapshot(
      fakeDb({
        locations: [
          { id: 'L1', country: 'DE' },
          { id: 'L2', country: 'US' },
        ],
        operators: [{ id: 'O1', name: 'Lufthansa' }],
        unlocks: [
          { achievementId: 'a1', unlockedAt: new Date(1000), triggeringJourneyId: 'j1' },
          { achievementId: 'a2', unlockedAt: null, triggeringJourneyId: null },
        ],
      }),
    );

    expect(snap.journeys).toHaveLength(1);
    expect(snap.refs.locationsById?.get('L1')).toEqual({ id: 'L1', country: 'DE' });
    expect(snap.refs.operatorsById?.get('O1')).toEqual({ id: 'O1', name: 'Lufthansa' });
    expect(snap.unlockedIds).toEqual(new Set(['a1', 'a2']));
    expect(snap.unlockedAtById.get('a1')).toEqual(new Date(1000));
    expect(snap.unlockedAtById.get('a2')).toBeNull();
    expect(snap.triggeringJourneyById.get('a1')).toBe('j1');
    expect(snap.triggeringJourneyById.get('a2')).toBeNull();
  });

  // Regression for the unhandled-promise-rejection bug: when the data source
  // rejects, loadStatsSnapshot must reject (and useStatsData wraps this single
  // call in try/catch → error state) rather than the failure escaping unhandled.
  it('rejects when the journeys source fails', async () => {
    mockedListJourneys.mockRejectedValue(new Error('db down'));

    await expect(loadStatsSnapshot(fakeDb({}))).rejects.toThrow('db down');
  });

  it('rejects when a table select fails', async () => {
    mockedListJourneys.mockResolvedValue([] as never);

    await expect(loadStatsSnapshot(fakeDb({}, { rejectSelectFor: operators }))).rejects.toThrow(
      'select boom',
    );
  });
});
