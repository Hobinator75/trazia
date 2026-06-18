import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { loadAchievements } from '@/lib/achievements/engine';
import type { Achievement, AchievementCategory } from '@/lib/achievements/types';

import { AchievementCard } from '../Achievements/AchievementCard';

const CATEGORY_ORDER: { id: AchievementCategory; labelKey: string }[] = [
  { id: 'milestones', labelKey: 'achievement_categories.milestones' },
  { id: 'geography', labelKey: 'achievement_categories.geography' },
  { id: 'distance', labelKey: 'achievement_categories.distance' },
  { id: 'airlines', labelKey: 'achievement_categories.airlines' },
  { id: 'aircraft', labelKey: 'achievement_categories.aircraft' },
  { id: 'hidden', labelKey: 'achievement_categories.hidden' },
  { id: 'premium', labelKey: 'achievement_categories.premium' },
];

const COLUMNS = 3;

interface CardEntry {
  achievement: Achievement;
  unlocked: boolean;
  unlockedAt: Date | null;
}

// Flat row model fed to the stats screen's FlashList. Each item is either a
// category header or one grid row of up to COLUMNS cards — so the whole stats
// screen recycles in a single virtualized list instead of eager-rendering all
// ~60 cards inside a ScrollView.
export type AchievementRow =
  | { kind: 'header'; id: string; labelKey: string }
  | { kind: 'cards'; id: string; cards: CardEntry[] };

export interface AchievementListData {
  rows: AchievementRow[];
  unlockedCount: number;
  totalVisible: number;
}

function bucketByCategory(
  achievements: Achievement[],
  unlockedIds: Set<string>,
): { id: AchievementCategory; labelKey: string; achievements: Achievement[] }[] {
  const groups = new Map<AchievementCategory, Achievement[]>();
  for (const a of achievements) {
    const cat = a.category ?? (a.hidden ? 'hidden' : 'milestones');
    const list = groups.get(cat) ?? [];
    list.push(a);
    groups.set(cat, list);
  }

  const out: { id: AchievementCategory; labelKey: string; achievements: Achievement[] }[] = [];
  for (const meta of CATEGORY_ORDER) {
    const list = groups.get(meta.id);
    if (!list || list.length === 0) continue;
    const visible = meta.id === 'hidden' ? list.filter((a) => unlockedIds.has(a.id)) : list;
    if (visible.length === 0) continue;
    out.push({ id: meta.id, labelKey: meta.labelKey, achievements: visible });
  }
  return out;
}

export function buildAchievementListData(
  unlockedIds: Set<string>,
  unlockedAtById: Map<string, Date | null>,
): AchievementListData {
  const achievements = loadAchievements();
  const groups = bucketByCategory(achievements, unlockedIds);

  const rows: AchievementRow[] = [];
  for (const group of groups) {
    rows.push({ kind: 'header', id: `h-${group.id}`, labelKey: group.labelKey });
    for (let i = 0; i < group.achievements.length; i += COLUMNS) {
      const cards = group.achievements.slice(i, i + COLUMNS).map((a) => ({
        achievement: a,
        unlocked: unlockedIds.has(a.id),
        unlockedAt: unlockedAtById.get(a.id) ?? null,
      }));
      rows.push({ kind: 'cards', id: `r-${group.id}-${i}`, cards });
    }
  }

  // Total counts ignore hidden-locked achievements so the visible "X von Y"
  // stays honest even before any of the secret ones unlock.
  const totalVisible = achievements.filter((a) => !(a.hidden && !unlockedIds.has(a.id))).length;
  return { rows, unlockedCount: unlockedIds.size, totalVisible };
}

export function AchievementsHeading({ unlocked, total }: { unlocked: number; total: number }) {
  const { t } = useTranslation();
  return (
    <View className="mx-4 mb-3 mt-3 flex-row items-baseline justify-between">
      <Text className="text-lg font-bold text-text-dark dark:text-text-light">
        {t('achievements_section.title')}
      </Text>
      <Text className="text-xs text-text-muted-light dark:text-text-muted">
        {t('achievements_section.summary', { unlocked, total })}
      </Text>
    </View>
  );
}

export function AchievementRowItem({
  row,
  onPressCard,
}: {
  row: AchievementRow;
  onPressCard: (id: string) => void;
}) {
  const { t } = useTranslation();

  if (row.kind === 'header') {
    return (
      <Text className="mx-4 mb-2 mt-2 text-xs font-semibold uppercase tracking-wider text-text-muted-light dark:text-text-muted">
        {t(row.labelKey)}
      </Text>
    );
  }

  return (
    <View className="mx-4 mb-3 flex-row" style={{ gap: 12 }}>
      {row.cards.map((entry) => (
        <View key={entry.achievement.id} style={{ width: '31%' }}>
          <AchievementCard
            achievement={entry.achievement}
            unlocked={entry.unlocked}
            unlockedAt={entry.unlockedAt}
            onPress={() => onPressCard(entry.achievement.id)}
          />
        </View>
      ))}
    </View>
  );
}
