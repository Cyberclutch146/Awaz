"use client";
import { locales, t as translate, type Locale, type StringKey } from "@awaz/shared";
import Link from "next/link";
import { createContext, use, useEffect, type ReactNode } from "react";

const LangContext = createContext<Locale>("en");

export function Lang({ locale, children }: { locale: Locale; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return (
    <LangContext value={locale}>
      <div lang={locale}>{children}</div>
    </LangContext>
  );
}

export function useLang() {
  const locale = use(LangContext);
  return { locale, t: (key: StringKey, vars?: Record<string, string | number>) => translate(locale, key, vars) };
}

export function LangSwitch() {
  const { locale } = useLang();
  return (
    <nav className="flex gap-1">
      {(Object.keys(locales) as Locale[]).map((l) => (
        <Link
          key={l}
          href={`?lang=${l}`}
          lang={l}
          aria-current={l === locale ? "true" : undefined}
          className={`flex min-h-12 min-w-12 items-center justify-center rounded-control px-3 text-body ${l === locale ? "font-bold underline underline-offset-4" : "text-secondary"}`}
        >
          {locales[l].nativeName}
        </Link>
      ))}
    </nav>
  );
}
