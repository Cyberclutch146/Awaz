import { locales, type Locale } from "@awaz/shared";

/** ?lang= as a language of the site. Outside Lang.tsx, because the server calls it. */
export const asLocale = (value: unknown): Locale => (typeof value === "string" && value in locales ? (value as Locale) : "en");
