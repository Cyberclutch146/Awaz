import en from './en.json';
import { locales, type Locale } from './locales';

// Metro and Next both replace this at build time.
declare const process: { env: { NODE_ENV?: string } };

export type StringKey = keyof typeof en;

// shortcut: no plural rules; switch to i18next when a string needs them.
export function t(locale: Locale, key: StringKey, vars?: Record<string, string | number>): string {
  let value = (locales[locale].strings as Partial<Record<StringKey, string>>)[key];
  if (!value) {
    if (process.env.NODE_ENV !== 'production') console.warn(`Missing string "${key}" for "${locale}"`);
    value = en[key] ?? key;
  }
  return value.replace(/\{(\w+)\}/g, (match, name) => String(vars?.[name] ?? match));
}
