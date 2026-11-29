import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { env } from '@/config/env';
import { prefs } from '@/utils/storage';

import en from './en.json';
import ur from './ur.json';

export const LOCALES = ['en', 'ur'] as const;
export type Locale = (typeof LOCALES)[number];
export const RTL_LOCALES: readonly Locale[] = ['ur'];

export const resources = { en: { translation: en }, ur: { translation: ur } } as const;

function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (LOCALES as readonly string[]).includes(v);
}

export function directionFor(locale: Locale): 'ltr' | 'rtl' {
  return RTL_LOCALES.includes(locale) ? 'rtl' : 'ltr';
}

function applyDocumentLocale(locale: Locale) {
  if (typeof document === 'undefined') return; // Node (some tests)
  document.documentElement.lang = locale;
  document.documentElement.dir = directionFor(locale);
}

const stored = prefs.get('locale');
const initial: Locale = isLocale(stored) ? stored : env.VITE_DEFAULT_LOCALE;

void i18n.use(initReactI18next).init({
  resources,
  lng: initial,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});
applyDocumentLocale(initial);

i18n.on('languageChanged', (lng) => {
  if (isLocale(lng)) {
    prefs.set('locale', lng);
    applyDocumentLocale(lng);
  }
});

export default i18n;
