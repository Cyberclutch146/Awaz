"use client";
import { ApiError, createApi, follow, type LiveIncident, type Trouble } from "@awaz/shared";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { API_URL, StoreContext, type Store } from "./Store";

const api = createApi(API_URL);
// Not randomUUID: browsers offer that only over https, and a test on the home Wi-Fi is not.
const newRef = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
const did = (work: Promise<unknown>) => work.then(() => true, (e: unknown) => e instanceof ApiError && e.trouble === "over");

/** Runs `loop` while the page can be seen. A phone with the tab behind another app spends nothing. */
function useWhileVisible(loop: (signal: AbortSignal) => void) {
  useEffect(() => {
    let stop: AbortController | null = null;
    const change = () => {
      if (document.visibilityState === "hidden") {
        stop?.abort();
        stop = null;
      } else if (!stop) {
        stop = new AbortController();
        loop(stop.signal);
      }
    };
    change();
    document.addEventListener("visibilitychange", change);
    return () => {
      document.removeEventListener("visibilitychange", change);
      stop?.abort();
    };
  }, [loop]);
}

/** "3 min ago" needs no more than this. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** One incident, for whoever has its link. */
export function LiveIncidentStore({ token, children }: { token: string; children: ReactNode }) {
  const [incident, setIncident] = useState<LiveIncident>();
  const [trouble, setTrouble] = useState<Trouble | null>();
  const now = useNow();
  const loop = useMemo(
    () => (signal: AbortSignal) => {
      follow<LiveIncident>((after, s) => api.read(token, after, s), { onNews: setIncident, onTrouble: setTrouble, signal });
    },
    [token],
  );
  useWhileVisible(loop);
  const store: Store = {
    demo: false,
    incidents: incident ? [incident] : [],
    trouble,
    now,
    ask: (id, text) => did(api.ask(id, text, newRef())),
    acknowledge: (id) => did(api.going(id)),
    close: (id) => did(api.close(id)),
  };
  return <StoreContext value={store}>{children}</StoreContext>;
}

/** Every incident, for the dispatcher. `onRefused` is called when the key is wrong. */
export function LiveQueueStore({ secret, onRefused, children }: { secret: string; onRefused: () => void; children: ReactNode }) {
  const [incidents, setIncidents] = useState<LiveIncident[]>([]);
  const [trouble, setTrouble] = useState<Trouble | null>();
  const now = useNow();
  const loop = useMemo(
    () => (signal: AbortSignal) => {
      follow((after, s) => api.queue(secret, after, s), {
        onNews: (news) => setIncidents(news.incidents),
        onTrouble: (t) => (t === "refused" || t === "missing" ? onRefused() : setTrouble(t)),
        signal,
      });
    },
    [secret, onRefused],
  );
  useWhileVisible(loop);
  const store: Store = {
    demo: false,
    incidents,
    trouble,
    now,
    ask: (id, text) => did(api.dispatcherAsk(secret, id, text, newRef())),
    acknowledge: (id) => did(api.going(id)),
    close: (id) => did(api.close(id)),
  };
  return <StoreContext value={store}>{children}</StoreContext>;
}
