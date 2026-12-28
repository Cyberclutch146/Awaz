"use client";
import type { Incident, Trouble } from "@awaz/shared";
import { createContext, use } from "react";

const zoned = new Date();
/** A moment as the pages write it: India's time, wherever the browser is. */
export const stamp = (ms: number) => {
  zoned.setTime(ms + 5.5 * 3600_000);
  return zoned.toISOString().replace("Z", "+05:30");
};
export const clock = (iso: string) => stamp(Date.parse(iso)).slice(11, 16);

/** Set when the site is built. Without it every page is the demo. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

/** Built on purpose for real use, and joined to a real server. Every other site calls the number simulated (D68). */
const REAL = process.env.NEXT_PUBLIC_BUILD === "production" && API_URL !== "";
/** Whether this page may speak of 112 itself. */
export const isReal = (incident?: Incident) => REAL && !incident?.test;

export type Store = {
  /** Made-up incidents, or real ones from the server. */
  demo: boolean;
  incidents: Incident[];
  /** Undefined until the first answer from the server; null while all is well. */
  trouble?: Trouble | null;
  now: number;
  /** Each says whether it got through. */
  ask: (id: string, text: string, from: "dispatcher" | "caregiver") => Promise<boolean>;
  /** "I'm going to help", with a name if one was given. */
  acknowledge: (id: string, name: string) => Promise<boolean>;
  /** Which of the helpers in the timeline is this browser. */
  me?: string;
  close: (id: string, falseAlarm?: boolean) => Promise<boolean>;
  /** Only for a dispatcher. */
  take?: (id: string) => Promise<boolean>;
  signOut?: () => void;
};
export const StoreContext = createContext<Store | null>(null);

export function useStore() {
  const value = use(StoreContext);
  if (!value) throw new Error("useStore needs MockStore or LiveStore");
  return value;
}
