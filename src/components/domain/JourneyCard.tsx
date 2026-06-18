import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import type { JourneyWithRefs } from '@/db/repositories/journey.repository';
import { formatInt } from '@/lib/i18n/formatNumber';
import { rtlFlipStyle } from '@/lib/i18n/rtl';
import { colors, modeColors } from '@/theme/colors';

const formatDate = (iso: string, locale: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatDistance = (km: number | null, locale: string): string => {
  if (km === null || !Number.isFinite(km)) return '—';
  if (km >= 100) return `${formatInt(km, locale)} km`;
  return `${km.toFixed(1)} km`;
};

const formatDuration = (minutes: number | null): string => {
  if (minutes === null || !Number.isFinite(minutes)) return '—';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
};

export interface JourneyCardProps {
  journey: JourneyWithRefs;
  onPress?: (journey: JourneyWithRefs) => void;
  onLongPress?: (journey: JourneyWithRefs) => void;
}

const FlightCardBody = memo(function FlightCardBody({
  journey,
  locale,
}: {
  journey: JourneyWithRefs;
  locale: string;
}) {
  const fromCode = journey.fromLocation?.iata ?? journey.fromLocation?.icao ?? '???';
  const toCode = journey.toLocation?.iata ?? journey.toLocation?.icao ?? '???';
  const operatorCode = journey.operator?.code ?? journey.operator?.name?.slice(0, 2) ?? '??';

  return (
    <>
      <View
        className="h-10 w-10 items-center justify-center rounded-full"
        style={{ backgroundColor: `${modeColors.flight}33` }}
      >
        <Text className="text-xs font-bold" style={{ color: modeColors.flight }}>
          {operatorCode.toUpperCase()}
        </Text>
      </View>

      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text className="text-lg font-bold tracking-wider text-text-dark dark:text-text-light">
            {fromCode}
          </Text>
          <Ionicons name="arrow-forward" size={14} color={colors.text.muted} style={rtlFlipStyle} />
          <Text className="text-lg font-bold tracking-wider text-text-dark dark:text-text-light">
            {toCode}
          </Text>
        </View>
        <Text className="text-xs text-text-muted-light dark:text-text-muted">
          {[journey.serviceNumber, formatDate(journey.date, locale)].filter(Boolean).join(' · ')}
        </Text>
        <Text className="text-xs text-text-muted-light dark:text-text-muted">
          {[formatDistance(journey.distanceKm, locale), formatDuration(journey.durationMinutes)]
            .filter((v) => v !== '—')
            .join(' · ') || '—'}
        </Text>
      </View>
    </>
  );
});

const TrainCardBody = memo(function TrainCardBody({
  journey,
  locale,
}: {
  journey: JourneyWithRefs;
  locale: string;
}) {
  const fromName = journey.fromLocation?.city ?? journey.fromLocation?.name ?? '?';
  const toName = journey.toLocation?.city ?? journey.toLocation?.name ?? '?';
  const opCode = journey.operator?.code ?? journey.operator?.name?.slice(0, 2) ?? '🚆';
  return (
    <>
      <View
        className="h-10 w-10 items-center justify-center rounded-full"
        style={{ backgroundColor: `${modeColors.train}33` }}
      >
        <Text className="text-xs font-bold" style={{ color: modeColors.train }}>
          {opCode.toUpperCase()}
        </Text>
      </View>

      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text
            className="text-base font-bold tracking-tight text-text-dark dark:text-text-light"
            numberOfLines={1}
          >
            {fromName}
          </Text>
          <Ionicons name="arrow-forward" size={14} color={colors.text.muted} style={rtlFlipStyle} />
          <Text
            className="text-base font-bold tracking-tight text-text-dark dark:text-text-light"
            numberOfLines={1}
          >
            {toName}
          </Text>
        </View>
        <Text className="text-xs text-text-muted-light dark:text-text-muted">
          {[journey.serviceNumber, formatDate(journey.date, locale)].filter(Boolean).join(' · ')}
        </Text>
        <Text className="text-xs text-text-muted-light dark:text-text-muted">
          {[formatDistance(journey.distanceKm, locale), formatDuration(journey.durationMinutes)]
            .filter((v) => v !== '—')
            .join(' · ') || '—'}
        </Text>
      </View>
    </>
  );
});

const GenericCardBody = memo(function GenericCardBody({
  journey,
  iconName,
  modeColor,
  locale,
}: {
  journey: JourneyWithRefs;
  iconName: React.ComponentProps<typeof Ionicons>['name'];
  modeColor: string;
  locale: string;
}) {
  const fromName = journey.fromLocation?.name ?? '?';
  const toName = journey.toLocation?.name ?? '?';
  return (
    <>
      <View
        className="h-10 w-10 items-center justify-center rounded-full"
        style={{ backgroundColor: `${modeColor}33` }}
      >
        <Ionicons name={iconName} size={20} color={modeColor} />
      </View>
      <View className="flex-1">
        <Text
          className="text-base font-semibold text-text-dark dark:text-text-light"
          numberOfLines={1}
        >
          {fromName} → {toName}
        </Text>
        <Text className="text-xs text-text-muted-light dark:text-text-muted">
          {formatDate(journey.date, locale)}
        </Text>
        <Text className="text-xs text-text-muted-light dark:text-text-muted">
          {[formatDistance(journey.distanceKm, locale), formatDuration(journey.durationMinutes)]
            .filter((v) => v !== '—')
            .join(' · ') || '—'}
        </Text>
      </View>
    </>
  );
});

export const JourneyCard = memo(function JourneyCard({
  journey,
  onPress,
  onLongPress,
}: JourneyCardProps) {
  const { i18n } = useTranslation();
  const locale = i18n.language;
  return (
    <Pressable
      onPress={() => onPress?.(journey)}
      onLongPress={() => onLongPress?.(journey)}
      delayLongPress={400}
      className="mx-4 my-1.5 flex-row items-center gap-3 rounded-2xl border border-border-light bg-surface-light px-3 py-3 active:opacity-80 dark:border-border-dark dark:bg-surface-dark"
    >
      {journey.mode === 'flight' ? (
        <FlightCardBody journey={journey} locale={locale} />
      ) : journey.mode === 'train' ? (
        <TrainCardBody journey={journey} locale={locale} />
      ) : journey.mode === 'car' ? (
        <GenericCardBody
          journey={journey}
          iconName="car"
          modeColor={modeColors.car}
          locale={locale}
        />
      ) : journey.mode === 'ship' ? (
        <GenericCardBody
          journey={journey}
          iconName="boat"
          modeColor={modeColors.ship}
          locale={locale}
        />
      ) : journey.mode === 'walk' ? (
        <GenericCardBody
          journey={journey}
          iconName="walk"
          modeColor={modeColors.other}
          locale={locale}
        />
      ) : journey.mode === 'bike' ? (
        <GenericCardBody
          journey={journey}
          iconName="bicycle"
          modeColor={modeColors.other}
          locale={locale}
        />
      ) : (
        <GenericCardBody
          journey={journey}
          iconName="ellipsis-horizontal"
          modeColor={modeColors.other}
          locale={locale}
        />
      )}

      <Ionicons name="chevron-forward" size={18} color={colors.text.muted} style={rtlFlipStyle} />
    </Pressable>
  );
});
