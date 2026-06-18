import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdaptiveBannerAd } from '@/components/domain/AdaptiveBannerAd';
import {
  AchievementRowItem,
  AchievementsHeading,
  buildAchievementListData,
  type AchievementRow,
} from '@/components/domain/Stats/AchievementsSection';
import { ChartsSection } from '@/components/domain/Stats/ChartsSection';
import { HeroCard } from '@/components/domain/Stats/HeroCard';
import { MoonProgressCard } from '@/components/domain/Stats/MoonProgressCard';
import { QuickNumbersGrid } from '@/components/domain/Stats/QuickNumbersGrid';
import { TopRoutesCard } from '@/components/domain/Stats/TopRoutesCard';
import { YearInReviewTeaser } from '@/components/domain/Stats/YearInReviewTeaser';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useStatsData } from '@/hooks/useStatsData';

export default function StatsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();
  const { stats, journeys, refs, unlockedIds, unlockedAtById, loading, error } = useStatsData();

  const listData = useMemo(
    () => buildAchievementListData(unlockedIds, unlockedAtById),
    [unlockedIds, unlockedAtById],
  );

  const onPressCard = useCallback(
    (id: string) => router.push({ pathname: '/stats/achievement/[id]', params: { id } }),
    [router],
  );

  const isEmpty = journeys.length === 0;

  // All non-achievement content rides as the list header so the whole screen
  // is one virtualized FlashList (the ~60 achievement cards used to render
  // eagerly inside a ScrollView).
  const header = useMemo(
    () => (
      <View>
        <View className="mb-2 px-4">
          <Text className="text-3xl font-bold tracking-tight text-text-dark dark:text-text-light">
            {t('stats.title')}
          </Text>
        </View>

        {isEmpty ? (
          <EmptyState
            icon="stats-chart-outline"
            title={t('stats.empty_title')}
            subtitle={t('stats.empty_subtitle')}
          />
        ) : (
          <>
            <HeroCard stats={stats} />
            <QuickNumbersGrid stats={stats} />
            <MoonProgressCard stats={stats} />
            <TopRoutesCard journeys={journeys} />
            <ChartsSection journeys={journeys} />
            <YearInReviewTeaser journeys={journeys} refs={refs} />
          </>
        )}

        <AchievementsHeading unlocked={listData.unlockedCount} total={listData.totalVisible} />
      </View>
    ),
    [t, isEmpty, stats, journeys, refs, listData.unlockedCount, listData.totalVisible],
  );

  const footer = useMemo(
    () => (
      <View className="px-2 pt-2">
        <AdaptiveBannerAd />
      </View>
    ),
    [],
  );

  if (loading && journeys.length === 0) {
    return <LoadingScreen subtitle={t('stats.loading')} />;
  }

  if (error && journeys.length === 0) {
    return (
      <View className="flex-1 items-center justify-center bg-background-light px-6 dark:bg-background-dark">
        <EmptyState
          icon="alert-circle-outline"
          title={t('error.db_error')}
          subtitle={t('error.storage')}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background-light dark:bg-background-dark">
      <FlashList
        data={listData.rows}
        keyExtractor={(item) => item.id}
        getItemType={(item) => item.kind}
        renderItem={({ item }: { item: AchievementRow }) => (
          <AchievementRowItem row={item} onPressCard={onPressCard} />
        )}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }}
      />
    </View>
  );
}
