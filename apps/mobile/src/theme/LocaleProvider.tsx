import { locales, t as translate, type Locale, type StringKey } from '@awaz/shared';
import { getLocales } from 'expo-localization';
import { createContext, use, useState, type ReactNode } from 'react';
import { load, save } from '../lib/db';

type LocaleValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: StringKey, vars?: Record<string, string | number>) => string;
};

const LocaleContext = createContext<LocaleValue | null>(null);

const deviceLocale = (): Locale => {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return code in locales ? (code as Locale) : 'en';
};

export const startLocale = () => load<Locale>('locale') ?? deviceLocale();

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setState] = useState(startLocale);
  const setLocale = (next: Locale) => {
    setState(next);
    save('locale', next);
  };
  const t: LocaleValue['t'] = (key, vars) => translate(locale, key, vars);
  return <LocaleContext value={{ locale, setLocale, t }}>{children}</LocaleContext>;
}

export function useLocale() {
  const value = use(LocaleContext);
  if (!value) throw new Error('useLocale needs LocaleProvider');
  return value;
}
