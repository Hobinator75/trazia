import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatFlightLabel, parseBcbp, type BcbpLeg } from '@/lib/import/bcbp';
import { pickAndParsePkpass } from '@/lib/import/pkpassFile';
import { useBoardingPassImport } from '@/lib/import/useBoardingPassImport';
import { useSnackbarStore } from '@/stores/snackbarStore';
import { rtlFlipStyle } from '@/lib/i18n/rtl';
import { colors } from '@/theme/colors';

// Paper passes commonly use PDF417; Wallet exports are usually Aztec.
const BARCODE_TYPES = ['aztec', 'qr', 'pdf417', 'datamatrix'] as const;

interface PendingLegs {
  legs: BcbpLeg[];
  anchorYear?: number;
}

export default function ScanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const showSnackbar = useSnackbarStore((s) => s.show);
  const { importLeg } = useBoardingPassImport();

  const [permission, requestPermission] = useCameraPermissions();
  const [locked, setLocked] = useState(false);
  const [pending, setPending] = useState<PendingLegs | null>(null);
  const unlockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) {
      void requestPermission();
    }
  }, [permission, requestPermission]);

  // Clear the resume-scan timer on unmount so it can't fire setLocked after
  // the modal has closed (no-op setState-after-unmount warning otherwise).
  useEffect(() => {
    return () => {
      if (unlockTimer.current) clearTimeout(unlockTimer.current);
    };
  }, []);

  // Parse a raw barcode string and either import the single leg or offer the
  // multi-leg picker. Returns true when the string was a valid pass.
  const handleRaw = useCallback(
    (raw: string, anchorYear?: number): boolean => {
      const parsed = parseBcbp(raw);
      if (!parsed.ok || parsed.legs.length === 0) {
        showSnackbar(t('import.invalid'), { variant: 'error' });
        return false;
      }
      if (parsed.legs.length === 1) {
        void importLeg(parsed.legs[0] as BcbpLeg, anchorYear);
      } else {
        setPending({ legs: parsed.legs, anchorYear });
      }
      return true;
    },
    [importLeg, showSnackbar, t],
  );

  const onBarcode = useCallback(
    (result: BarcodeScanningResult) => {
      if (locked) return;
      setLocked(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const ok = handleRaw(result.data);
      // On failure, resume scanning after a short pause to debounce repeats.
      if (!ok) unlockTimer.current = setTimeout(() => setLocked(false), 1500);
    },
    [locked, handleRaw],
  );

  const onPickFile = useCallback(async () => {
    const result = await pickAndParsePkpass();
    if (result.ok) {
      handleRaw(result.message, result.anchorYear);
    } else if (result.reason !== 'cancelled') {
      showSnackbar(t('import.file_failed'), { variant: 'error' });
    }
  }, [handleRaw, showSnackbar, t]);

  const close = () => router.back();

  const Header = (
    <View
      className="absolute left-0 right-0 top-0 z-10 flex-row items-center justify-between px-4"
      style={{ paddingTop: insets.top + 8, paddingBottom: 8 }}
    >
      <Text className="text-base font-semibold text-white">{t('import.scan_title')}</Text>
      <Pressable onPress={close} hitSlop={12} accessibilityLabel={t('import.close')}>
        <Ionicons name="close" size={28} color="white" />
      </Pressable>
    </View>
  );

  // --- permission denied / restricted: friendly fallback + file import ------
  if (permission && !permission.granted && !permission.canAskAgain) {
    return (
      <View
        className="flex-1 bg-background-light px-6 dark:bg-background-dark"
        style={{ paddingTop: insets.top + 56, paddingBottom: insets.bottom + 24 }}
      >
        <View
          className="absolute left-0 right-0 top-0 flex-row justify-end px-4"
          style={{ paddingTop: insets.top + 8 }}
        >
          <Pressable onPress={close} hitSlop={12} accessibilityLabel={t('import.close')}>
            <Ionicons name="close" size={28} color={colors.text.muted} />
          </Pressable>
        </View>
        <View className="flex-1 items-center justify-center gap-4">
          <Ionicons name="camera-outline" size={48} color={colors.text.muted} />
          <Text className="text-center text-lg font-semibold text-text-dark dark:text-text-light">
            {t('import.perm_denied_title')}
          </Text>
          <Text className="text-center text-sm text-text-muted-light dark:text-text-muted">
            {t('import.perm_denied_body')}
          </Text>
          <Pressable
            onPress={() => void Linking.openSettings()}
            className="mt-2 rounded-full bg-primary px-5 py-3 active:opacity-80"
          >
            <Text className="font-semibold text-white">{t('import.open_settings')}</Text>
          </Pressable>
          <Pressable onPress={() => void onPickFile()} className="mt-1 px-5 py-3">
            <Text className="font-semibold text-primary">{t('import.pick_file')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // --- multi-leg picker -----------------------------------------------------
  if (pending) {
    return (
      <View
        className="flex-1 bg-background-light px-4 dark:bg-background-dark"
        style={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}
      >
        <View className="mb-4 flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-text-dark dark:text-text-light">
            {t('import.pick_leg_title')}
          </Text>
          <Pressable onPress={close} hitSlop={12} accessibilityLabel={t('import.close')}>
            <Ionicons name="close" size={26} color={colors.text.muted} />
          </Pressable>
        </View>
        <Text className="mb-3 text-sm text-text-muted-light dark:text-text-muted">
          {t('import.pick_leg_body', { count: pending.legs.length })}
        </Text>
        <ScrollView contentContainerStyle={{ gap: 10 }}>
          {pending.legs.map((leg, i) => (
            <Pressable
              key={`${leg.from}-${leg.to}-${i}`}
              onPress={() => void importLeg(leg, pending.anchorYear)}
              className="flex-row items-center justify-between rounded-xl border border-border-light bg-surface-light px-4 py-3 active:opacity-80 dark:border-border-dark dark:bg-surface-dark"
            >
              <View>
                <Text className="text-base font-semibold text-text-dark dark:text-text-light">
                  {leg.from} → {leg.to}
                </Text>
                <Text className="text-xs text-text-muted-light dark:text-text-muted">
                  {formatFlightLabel(leg)}
                  {leg.seat ? ` · ${leg.seat}` : ''}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={colors.text.muted}
                style={rtlFlipStyle}
              />
            </Pressable>
          ))}
        </ScrollView>
      </View>
    );
  }

  // --- live camera ----------------------------------------------------------
  return (
    <View className="flex-1 bg-black">
      {permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
          onBarcodeScanned={locked ? undefined : onBarcode}
        />
      ) : null}

      {Header}

      {/* viewfinder */}
      <View className="flex-1 items-center justify-center">
        <View style={styles.frame} className="rounded-3xl border-2 border-white/80" />
        <Text className="mt-6 px-10 text-center text-sm text-white/90">
          {t('import.scan_hint')}
        </Text>
      </View>

      <View className="absolute left-0 right-0 items-center" style={{ bottom: insets.bottom + 24 }}>
        <Pressable
          onPress={() => void onPickFile()}
          className="flex-row items-center gap-2 rounded-full bg-white/15 px-5 py-3 active:opacity-80"
        >
          <Ionicons name="document-outline" size={18} color="white" />
          <Text className="font-semibold text-white">{t('import.pick_file')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '78%',
    aspectRatio: 1.3,
    maxWidth: 360,
  },
});
