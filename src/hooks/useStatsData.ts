import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { db } from '@/db/client';
import { type JourneyWithRefs } from '@/db/repositories/journey.repository';
import { aggregateStatsMemo, type Stats, type StatsRefs } from '@/lib/stats';
import { useAchievementStore } from '@/stores/achievementStore';

import { loadStatsSnapshot } from './statsData';

export interface StatsData {
  journeys: JourneyWithRefs[];
  stats: Stats;
  refs: StatsRefs;
  unlockedIds: Set<string>;
  unlockedAtById: Map<string, Date | null>;
  triggeringJourneyById: Map<string, string | null>;
  loading: boolean;
  error: Error | null;
  reload: () => Promise<void>;
}

export function useStatsData(): StatsData {
  const [journeys, setJourneys] = useState<JourneyWithRefs[]>([]);
  const [refs, setRefs] = useState<StatsRefs>({});
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());
  const [unlockedAtById, setUnlockedAtById] = useState<Map<string, Date | null>>(new Map());
  const [triggeringJourneyById, setTriggeringJourneyById] = useState<Map<string, string | null>>(
    new Map(),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const snapshot = await loadStatsSnapshot(db);
      setJourneys(snapshot.journeys);
      setRefs(snapshot.refs);
      setUnlockedIds(snapshot.unlockedIds);
      setUnlockedAtById(snapshot.unlockedAtById);
      setTriggeringJourneyById(snapshot.triggeringJourneyById);
      setError(null);
    } catch (e) {
      // Surface the failure as state instead of letting the rejection float
      // up as an unhandled promise rejection (which crashed the stats screen).
      setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  useEffect(() => {
    const unsub = useAchievementStore.getState().addListener(() => {
      void reload();
    });
    return unsub;
  }, [reload]);

  // Reference-equality memoised; keeps recomputation out of focus events
  // when journeys/refs haven't changed (which is most refocus events).
  const stats = useMemo(() => aggregateStatsMemo(journeys, refs), [journeys, refs]);

  return {
    journeys,
    stats,
    refs,
    unlockedIds,
    unlockedAtById,
    triggeringJourneyById,
    loading,
    error,
    reload,
  };
}
