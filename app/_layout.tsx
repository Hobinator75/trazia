import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '../global.css';
// Must precede any three / @react-three/fiber import: stubs globalThis.document
// so Hermes Release builds don't crash inside three's ImageUtils paths.
import '@/lib/three/three-dom-shim';

import { AchievementToast } from '@/components/ui/AchievementToast';
import { ConfettiLayer } from '@/components/ui/ConfettiLayer';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { Snackbar } from '@/components/ui/Snackbar';
import { useDbReady } from '@/hooks/useDbReady';
import { useOnThisDaySync } from '@/hooks/useOnThisDaySync';
import { useResolvedScheme } from '@/hooks/useResolvedScheme';
import { useThemeBinding } from '@/hooks/useThemeBinding';
import { useI18nBinding } from '@/i18n/useI18nBinding';
import { configureAds, ensureConsent } from '@/lib/ads';
import { configureIap, refreshCustomerInfo } from '@/lib/iap';
import { trackAppOpened } from '@/lib/observability/analytics';
import { configureSentry } from '@/lib/observability/sentry';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { colors, paletteFor } from '@/theme/colors';

export default function RootLayout() {
  useThemeBinding();
  useI18nBinding();
  const scheme = useResolvedScheme();
  const palette = paletteFor(scheme);

  const hydrateOnboarding = useOnboardingStore((s) => s.hydrate);
  const onboardingHydrated = useOnboardingStore((s) => s.hydrated);
  const onboardingCompleted = useOnboardingStore((s) => s.completed);
  const { t } = useTranslation();

  useEffect(() => {
    void hydrateOnboarding();
    void configureIap();
    void configureSentry();
    void trackAppOpened();
    void (async () => {
      await ensureConsent();
      await configureAds();
    })();
  }, [hydrateOnboarding]);

  // Re-verify entitlements when the app returns to the foreground so a refund
  // or subscription lapse that happened off-app is reflected without requiring
  // a cold restart (audit IAP-F2/F3). No-op on the mock/unavailable adapters.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refreshCustomerInfo();
    });
    return () => sub.remove();
  }, []);

  const navTheme = {
    ...(scheme === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(scheme === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: palette.background,
      card: palette.surface,
      text: palette.text,
      primary: colors.primary,
      border: palette.border,
    },
  };

  const { ready, error } = useDbReady();
  useOnThisDaySync(ready);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <ErrorBoundary>
            {error ? (
              <LoadingScreen title={t('error.db_error')} subtitle={error.message} />
            ) : !ready || !onboardingHydrated ? (
              <LoadingScreen subtitle={t('error.db_loading')} />
            ) : (
              <Stack screenOptions={{ headerShown: false }}>
                {onboardingCompleted ? (
                  <Stack.Screen name="(tabs)" />
                ) : (
                  <Stack.Screen name="onboarding" />
                )}
              </Stack>
            )}
            <AchievementToast />
            <ConfettiLayer />
            <Snackbar />
          </ErrorBoundary>
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
