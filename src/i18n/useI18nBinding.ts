import { reloadAppAsync } from 'expo';
import * as Localization from 'expo-localization';
import { useEffect } from 'react';
import { I18nManager } from 'react-native';

import { useSettingsStore } from '@/stores/settings.store';

import {
  ensureI18nInitialized,
  isRTLLocale,
  normalizeLocale,
  type SupportedLocale,
} from './config';

// Keep the native layout direction in sync with the active locale. React
// Native can only flip the whole view tree to RTL at startup, so when the
// direction actually changes we set it and reload the JS bundle once. The
// guard (`isRTL !== shouldBeRTL`) means this is a no-op on every launch
// where the direction already matches — no reload loop.
function applyLayoutDirection(locale: SupportedLocale): void {
  const shouldBeRTL = isRTLLocale(locale);
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL === shouldBeRTL) return;
  I18nManager.forceRTL(shouldBeRTL);
  void reloadAppAsync().catch(() => {
    // Reload is best-effort (e.g. unavailable in some dev runtimes); the
    // new direction still applies on the next manual restart.
  });
}

// Initialise i18next on first mount and react to user-driven locale
// changes. When the user has not yet picked a language (locale === null)
// we render the UI in the device locale, but we do *not* persist that
// choice — the onboarding language step still appears and the user's
// confirmed selection is what gets saved.
export function useI18nBinding(): void {
  const locale = useSettingsStore((s) => s.locale);

  useEffect(() => {
    const effective: SupportedLocale =
      locale ?? normalizeLocale(Localization.getLocales()[0]?.languageTag);
    ensureI18nInitialized(effective);
    applyLayoutDirection(effective);
  }, [locale]);
}
