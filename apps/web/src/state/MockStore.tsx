"use client";
// The demo: the four fixture incidents, in memory, with a scripted caller.
import { incidents, type Incident, type Message, type TimelineEvent } from "@awaz/shared";
import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { stamp, StoreContext, type Store } from "./Store";

type Action =
  | { type: "message"; id: string; message: Message }
  | { type: "acknowledge"; id: string; at: string }
  | { type: "close"; id: string; at: string };

const log = (i: Incident, event: TimelineEvent): Incident => ({ ...i, timeline: [...i.timeline, event] });

export function reducer(all: Incident[], action: Action): Incident[] {
  return all.map((i) => {
    if (i.id !== action.id || i.status === "closed" || i.status === "falseAlarm") return i;
    if (action.type === "message") {
      const { message } = action;
      const kind = message.from === "user" ? "reply" : "question";
      return log({ ...i, messages: [...i.messages, message] }, { at: message.at, kind });
    }
    if (action.type === "acknowledge") return log(i, { at: action.at, kind: "acknowledged" });
    return log({ ...i, status: "closed" }, { at: action.at, kind: "closed" });
  });
}

/** Demo time: the fixtures happened on one afternoon, so the clock starts there and runs on. */
const DEMO_START = Date.parse("2026-12-08T14:05:20+05:30");

const answers = ["Yes", "No", "I don't know"];
const ANSWER_MS = 2000;

export function MockStore({ children, initial = incidents }: { children: ReactNode; initial?: Incident[] }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const [now, setNow] = useState(DEMO_START);
  const asked = useRef(0);
  const nowRef = useRef(now);

  useEffect(() => {
    const id = setInterval(() => {
      nowRef.current += 1000;
      setNow(nowRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const at = () => stamp(nowRef.current);
  const ask: Store["ask"] = async (id, text, from) => {
    dispatch({ type: "message", id, message: { from, text, at: at() } });
    const answer = answers[asked.current++ % answers.length];
    setTimeout(() => dispatch({ type: "message", id, message: { from: "user", text: answer, at: at() } }), ANSWER_MS);
    return true;
  };

  return (
    <StoreContext
      value={{
        demo: true,
        incidents: state,
        trouble: null,
        now,
        ask,
        acknowledge: async (id) => {
          dispatch({ type: "acknowledge", id, at: at() });
          return true;
        },
        close: async (id) => {
          dispatch({ type: "close", id, at: at() });
          return true;
        },
      }}
    >
      {children}
    </StoreContext>
  );
}
