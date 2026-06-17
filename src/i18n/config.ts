import i18n, { changeLanguage as i18nChangeLanguage, use as i18nUse } from 'i18next';
import { initReactI18next } from 'react-i18next';

import ar from './locales/ar.json';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import it from './locales/it.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import nl from './locales/nl.json';
import pl from './locales/pl.json';
import pt from './locales/pt.json';
import ru from './locales/ru.json';
import tr from './locales/tr.json';
import zh from './locales/zh.json';

// Every language offered in the picker ships with a complete bundle in
// src/i18n/locales/<code>.json and is registered in `resources` below.
// `fallbackLng: 'en'` only ever kicks in if a future key is forgotten in
// one bundle — the locale-coverage test guards against that.
export type SupportedLocale =
  | 'de'
  | 'en'
  | 'es'
  | 'fr'
  | 'it'
  | 'pt'
  | 'nl'
  | 'pl'
  | 'tr'
  | 'ru'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'ar';

export const SUPPORTED_LOCALES: readonly {
  code: SupportedLocale;
  nativeName: string;
  isRTL?: boolean;
}[] = [
  { code: 'de', nativeName: 'Deutsch' },
  { code: 'en', nativeName: 'English' },
  { code: 'es', nativeName: 'Español' },
  { code: 'fr', nativeName: 'Français' },
  { code: 'it', nativeName: 'Italiano' },
  { code: 'pt', nativeName: 'Português' },
  { code: 'nl', nativeName: 'Nederlands' },
  { code: 'pl', nativeName: 'Polski' },
  { code: 'tr', nativeName: 'Türkçe' },
  { code: 'ru', nativeName: 'Русский' },
  { code: 'zh', nativeName: '中文' },
  { code: 'ja', nativeName: '日本語' },
  { code: 'ko', nativeName: '한국어' },
  { code: 'ar', nativeName: 'العربية', isRTL: true },
];

const resources = {
  de: { translation: de },
  en: { translation: en },
  es: { translation: es },
  fr: { translation: fr },
  it: { translation: it },
  pt: { translation: pt },
  nl: { translation: nl },
  pl: { translation: pl },
  tr: { translation: tr },
  ru: { translation: ru },
  zh: { translation: zh },
  ja: { translation: ja },
  ko: { translation: ko },
  ar: { translation: ar },
} as const;

let initialized = false;

export function ensureI18nInitialized(initialLocale: SupportedLocale = 'en'): typeof i18n {
  if (initialized) {
    if (i18n.language !== initialLocale) {
      void i18nChangeLanguage(initialLocale);
    }
    return i18n;
  }
  initialized = true;
  void i18nUse(initReactI18next).init({
    resources,
    lng: initialLocale,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    returnNull: false,
    compatibilityJSON: 'v4',
  });
  return i18n;
}

export function normalizeLocale(input: string | null | undefined): SupportedLocale {
  if (!input) return 'en';
  const lower = input.toLowerCase();
  // Match by language prefix (e.g. "de-AT" → "de", "zh-Hans-CN" → "zh").
  const prefix = lower.split(/[-_]/)[0];
  const match = SUPPORTED_LOCALES.find((entry) => entry.code === prefix);
  return match ? match.code : 'en';
}

export function isRTLLocale(code: SupportedLocale): boolean {
  return SUPPORTED_LOCALES.find((entry) => entry.code === code)?.isRTL === true;
}

export default i18n;
