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

type Me = { ref: string; helper?: string };
/** Who this browser is for one incident, so that "You said you're going" is still there after a reload. */
const recall = (token: string): Me => {
  try {
    const kept = JSON.parse(localStorage.getItem(`awaz-${token}`) ?? "null") as Me | null;
    if (kept?.ref) return kept;
  } catch {
    // Private windows may refuse. Then it lasts as long as the page.
  }
  return { ref: newRef() };
};
const remember = (token: string, me: Me) => {
  try {
    localStorage.setItem(`awaz-${token}`, JSON.stringify(me));
  } catch {}
};

/** One incident, for whoever has its link. */
export function LiveIncidentStore({ token, children }: { token: string; children: ReactNode }) {
  const [incident, setIncident] = useState<LiveIncident>();
  const [trouble, setTrouble] = useState<Trouble | null>();
  const now = useNow();
  // Nothing of it is drawn before the incident has come, so the server's page is the same.
  const [me, setMe] = useState<Me>(() => (typeof window === "undefined" ? { ref: "" } : recall(token)));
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
    me: me.helper,
    acknowledge: (id, name) => {
      // Before it goes, so that a second try after a lost answer is still the same helper.
      remember(token, me);
      return did(
        api.going(id, name, me.ref).then((answer) => {
          const known = { ...me, helper: answer?.helper };
          remember(token, known);
          setMe(known);
        }),
      );
    },
    close: (id) => did(api.close(id)),
  };
  return <StoreContext value={store}>{children}</StoreContext>;
}

/** What to use as the key from now on, or what went wrong. Before anyone has a name here, the password is the shared key. */
export const signIn = (name: string, password: string): Promise<{ secret: string } | { trouble: Trouble }> =>
  api.signIn(name, password).then(
    (session) => ({ secret: session!.token }),
    (e: unknown) => {
      const trouble = e instanceof ApiError ? e.trouble : "offline";
      return trouble === "missing" ? { secret: password } : { trouble };
    },
  );

/** Every incident, for the dispatcher. `onRefused` is called when the key is wrong. */
export function LiveQueueStore({ secret, onRefused, onSignOut, children }: { secret: string; onRefused: () => void; onSignOut: () => void; children: ReactNode }) {
  const [incidents, setIncidents] = useState<LiveIncident[]>([]);
  const [trouble, setTrouble] = useState<Trouble | null>();
  const now = useNow();
  // Also behind another tab, whose title then says that somebody needs help.
  useEffect(() => {
    const stop = new AbortController();
    follow((after, s) => api.queue(secret, after, s), {
      onNews: (news) => setIncidents(news.incidents),
      onTrouble: (t) => (t === "refused" || t === "missing" ? onRefused() : setTrouble(t)),
      signal: stop.signal,
    });
    return () => stop.abort();
  }, [secret, onRefused]);
  const store: Store = {
    demo: false,
    incidents,
    trouble,
    now,
    ask: (id, text) => did(api.dispatcherAsk(secret, id, text, newRef())),
    acknowledge: async () => false,
    take: (id) => did(api.take(secret, id)),
    close: (id, falseAlarm = false) => did(api.dispatcherClose(secret, id, falseAlarm)),
    signOut: () => {
      api.signOut(secret).catch(() => {});
      onSignOut();
    },
  };
  return <StoreContext value={store}>{children}</StoreContext>;
}
