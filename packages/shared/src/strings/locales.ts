import bn from './bn.json';
import en from './en.json';
import hi from './hi.json';

// Adding a language: one strings file, one line here.
export const locales = {
  en: { nativeName: 'English', fontKey: 'latin', lineHeightScale: 1, strings: en },
  bn: { nativeName: 'বাংলা', fontKey: 'bengali', lineHeightScale: 1.25, strings: bn },
  hi: { nativeName: 'हिन्दी', fontKey: 'devanagari', lineHeightScale: 1.25, strings: hi },
} as const;

export type Locale = keyof typeof locales;
