import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Globe3DContainer } from '@/components/domain/Globe3DContainer';
import { MapView2D } from '@/components/domain/MapView2D';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useJourneys } from '@/hooks/useJourneys';
import { colors } from '@/theme/colors';

type Mode = '2d' | '3d';

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { journeys, loading } = useJourneys();
  const [mode, setMode] = useState<Mode>('2d');
  // The 3D globe owns an expensive WebGL context + earth-texture upload.
  // Mount it lazily on first use, then KEEP it mounted and just toggle
  // visibility + its render loop (active) so flipping 2D⇄3D never rebuilds
  // the GL context. Users who never open 3D never pay for it.
  const [globeMounted, setGlobeMounted] = useState(false);

  if (loading && journeys.length === 0) {
    return <LoadingScreen subtitle={t('map.loading')} />;
  }

  const isEmpty = journeys.length === 0;
  const is3D = mode === '3d';

  const show3D = (): void => {
    setGlobeMounted(true);
    setMode('3d');
  };

  return (
    <View className="flex-1 bg-background-light dark:bg-background-dark">
      {/* 2D base layer — always mounted. */}
      <MapView2D journeys={journeys} />

      {/* 3D overlay — mounted lazily then kept alive; hidden (and its render
          loop paused) when in 2D so the GL context/texture survive the toggle. */}
      {globeMounted ? (
        <View
          style={[StyleSheet.absoluteFill, { opacity: is3D ? 1 : 0, zIndex: is3D ? 1 : 0 }]}
          pointerEvents={is3D ? 'auto' : 'none'}
        >
          <Globe3DContainer journeys={journeys} active={is3D} />
        </View>
      ) : null}

      {isEmpty ? (
        <View
          pointerEvents="none"
          className="absolute left-4 right-4 items-center"
          style={{ bottom: insets.bottom + 24, zIndex: 10 }}
        >
          <View className="flex-row items-center gap-2 rounded-full border border-border-light bg-surface-light/85 px-4 py-2 dark:border-border-dark dark:bg-surface-dark/85">
            <Ionicons name="globe-outline" size={14} color={colors.text.light} />
            <Text className="text-xs text-text-dark dark:text-text-light">{t('map.empty')}</Text>
          </View>
        </View>
      ) : null}

      <View
        className="absolute end-4 flex-row gap-1 rounded-full border border-border-light bg-surface-light/80 p-1 dark:border-border-dark dark:bg-surface-dark/80"
        style={{ top: insets.top + 8, zIndex: 10 }}
      >
        <Pressable
          onPress={show3D}
          accessibilityRole="button"
          accessibilityState={{ selected: is3D }}
          accessibilityLabel={t('map.mode_3d')}
          className={`flex-row items-center gap-1 rounded-full px-3 py-1.5 ${
            is3D ? 'bg-primary/30' : ''
          }`}
        >
          <Ionicons
            name="globe-outline"
            size={14}
            color={is3D ? colors.primary : colors.text.light}
          />
          <Text
            className={`text-xs ${is3D ? 'text-primary' : 'text-text-dark dark:text-text-light'}`}
          >
            {t('map.mode_3d')}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setMode('2d')}
          accessibilityRole="button"
          accessibilityState={{ selected: !is3D }}
          accessibilityLabel={t('map.mode_2d')}
          className={`flex-row items-center gap-1 rounded-full px-3 py-1.5 ${
            !is3D ? 'bg-primary/30' : ''
          }`}
        >
          <Ionicons
            name="map-outline"
            size={14}
            color={!is3D ? colors.primary : colors.text.light}
          />
          <Text
            className={`text-xs ${!is3D ? 'text-primary' : 'text-text-dark dark:text-text-light'}`}
          >
            {t('map.mode_2d')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
