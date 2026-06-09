import { listJourneysWithRefs, type JourneyWithRefs } from '@/db/repositories/journey.repository';
import { achievementUnlocks, locations, operators } from '@/db/schema';
import type { DrizzleDb } from '@/db/types';
import type { StatsRefs } from '@/lib/stats';

export interface StatsSnapshot {
  journeys: JourneyWithRefs[];
  refs: StatsRefs;
  unlockedIds: Set<string>;
  unlockedAtById: Map<string, Date | null>;
  triggeringJourneyById: Map<string, string | null>;
}

// Loads and assembles everything the stats screen needs in one shot. Rejects
// if any underlying query fails — `useStatsData` translates that rejection
// into a surfaced error state instead of an unhandled promise rejection.
// Extracted from the hook so the data assembly + failure path are unit
// testable without a React renderer.
export async function loadStatsSnapshot(database: DrizzleDb): Promise<StatsSnapshot> {
  const [allJourneys, allLocations, allOperators, allUnlocks] = await Promise.all([
    listJourneysWithRefs(database),
    database.select().from(locations),
    database.select().from(operators),
    database.select().from(achievementUnlocks),
  ]);

  const unlockedIds = new Set<string>();
  const unlockedAtById = new Map<string, Date | null>();
  const triggeringJourneyById = new Map<string, string | null>();
  for (const u of allUnlocks) {
    unlockedIds.add(u.achievementId);
    unlockedAtById.set(u.achievementId, u.unlockedAt ?? null);
    triggeringJourneyById.set(u.achievementId, u.triggeringJourneyId ?? null);
  }

  return {
    journeys: allJourneys,
    refs: {
      locationsById: new Map(allLocations.map((l) => [l.id, { id: l.id, country: l.country }])),
      operatorsById: new Map(allOperators.map((o) => [o.id, { id: o.id, name: o.name }])),
    },
    unlockedIds,
    unlockedAtById,
    triggeringJourneyById,
  };
}
