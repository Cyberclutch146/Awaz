import { cssVars } from "@awaz/shared";
import type { Metadata } from "next";
import {
  Atkinson_Hyperlegible_Mono,
  Atkinson_Hyperlegible_Next,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
} from "next/font/google";
import { MockStore } from "../src/state/MockStore";
import "./globals.css";

const latin = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-latin" });
const bengali = Noto_Sans_Bengali({ subsets: ["bengali"], variable: "--font-bengali", preload: false });
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari", preload: false });
const code = Atkinson_Hyperlegible_Mono({ subsets: ["latin"], variable: "--font-code" });

export const metadata: Metadata = {
  title: "Awaz",
  description: "Emergency Voice Bridge",
};

const vars = `:root{${cssVars("light")}}@media (prefers-color-scheme:dark){:root{${cssVars("dark")}}}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The page sets the real language from ?lang= (src/state/Lang.tsx).
    <html lang="en" className={[latin, bengali, devanagari, code].map((f) => f.variable).join(" ")} suppressHydrationWarning>
      <head>
        <style>{vars}</style>
      </head>
      <body>
        <MockStore>{children}</MockStore>
      </body>
    </html>
  );
}
