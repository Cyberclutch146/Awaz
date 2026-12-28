"use client";
// Parts both pages share: the message on its sign, the "what Awaz heard" strip, the conversation, the timeline.
import {
  hasPicture, messageLines, phraseIds, profileLines, sentByLine, type Incident, type Locale, type MessageLine, type PhraseId, type StringKey, type TimelineEvent,
} from "@awaz/shared";
import { mdiAlertCircle, mdiCheck, mdiGestureTap, mdiHelpCircleOutline, mdiInformationOutline, mdiPhoneOff, mdiWifiOff } from "@mdi/js";
import { useId, useState } from "react";
import { useLang } from "../state/Lang";
import { clock, isReal, useStore } from "../state/Store";
import { Banner, Button, Chip, Field, Icon, Mono, Pictogram, RowItem, Rows, SectionTitle } from "./index";

export const messageOf = ({ report }: Incident, locale: Locale) => ({
  ids: phraseIds(report), profile: profileLines(locale, report), lines: messageLines(locale, report), sentBy: sentByLine(locale),
});

export const firstNameOf = (i: Incident) => i.report.person.name.split(" ")[0];

/** What the emergency number is called for this incident. A test never says 112. */
export const useNumber = () => {
  const { t } = useLang();
  return (incident?: Incident) => (isReal(incident) ? "112" : t("home.simulatedNumber"));
};

/** What this page is: a demo, a test build, a test report on the real site, or the real thing. */
export function useWhat() {
  const { t } = useLang();
  const { demo } = useStore();
  const number = useNumber();
  return (incident?: Incident) =>
    demo ? t("web.demo") : isReal(incident) ? t("web.not112") : isReal() ? t("web.testReport") : t("web.testNumber", { number: number(incident) });
}

/** At the top of every page: what it is, and whether it is out of date. */
export function TopLine({ incident }: { incident?: Incident }) {
  const { t } = useLang();
  const { trouble } = useStore();
  const what = useWhat();
  return (
    <>
      {(trouble === "offline" || trouble === "busy") && <Banner icon={mdiWifiOff}>{t("web.offline")}</Banner>}
      <Banner icon={mdiInformationOutline}>{what(incident)}</Banner>
    </>
  );
}

/** The other end has gone quiet. That can be a call or no signal, so it says both. */
export function PhoneQuiet({ incident }: { incident: Incident }) {
  const { t } = useLang();
  if (!incident.phoneQuietSince) return null;
  return (
    <p role="status" className="flex items-center gap-3 rounded-card bg-surface p-4 font-semibold text-warn">
      <Icon path={mdiPhoneOff} className="shrink-0" />
      {t("web.phoneQuiet", { time: clock(incident.phoneQuietSince) })}
    </p>
  );
}

export function NotSent() {
  const { t } = useLang();
  return (
    <p role="alert" className="flex items-center gap-2 font-semibold text-warn">
      <Icon path={mdiAlertCircle} size={20} />
      {t("web.notSent")}
    </p>
  );
}

/** Coordinates and how good they are, or "Unknown". */
export function Coordinates({ incident }: { incident: Incident }) {
  const { t } = useLang();
  const { lat, lon, accuracy_m } = incident.report.location;
  if (lat === null || lon === null) return t("web.unknown");
  return (
    <>
      <Mono>
        {lat.toFixed(5)}, {lon.toFixed(5)}
      </Mono>
      {accuracy_m !== null && <> · {t("web.accuracy", { meters: Math.round(accuracy_m) })}</>}
    </>
  );
}

export function MessageSign({ lines, ids, marked, big }: { lines: MessageLine[]; ids: PhraseId[]; marked: PhraseId | null; big?: boolean }) {
  return (
    <div className="rounded-card bg-sign p-1 text-on-sign">
      <div className="flex flex-col gap-3 rounded-inner border-2 border-on-sign/35 p-4">
        {ids.some(hasPicture) && (
          <div className="flex gap-3">
            {ids.filter(hasPicture).map((id) => (
              <Pictogram key={id} name={id} on="sign" size={big ? 56 : 40} />
            ))}
          </div>
        )}
        {lines.map((line, i) => {
          const on = !!marked && line.from?.includes(marked);
          return (
            <p
              key={i}
              className={`font-bold ${big ? "text-headline" : "text-title"} ${marked ? "border-l-8 pl-3" : ""} ${on ? "border-lamp" : "border-sign"}`}
            >
              {line.text}
            </p>
          );
        })}
      </div>
    </div>
  );
}

export function HeardStrip({ incident, marked, onMark }: {
  incident: Incident; marked: PhraseId | null; onMark: (id: PhraseId | null) => void;
}) {
  const { t } = useLang();
  if (!incident.report.evidence.length) return null;
  return (
    <section>
      <SectionTitle>{t("web.heard")}</SectionTitle>
      <div className="flex flex-wrap gap-3">
        {incident.report.evidence.map(({ phrase_id: id, confidence }) => (
          <Chip
            key={id}
            selected={marked === id}
            icon={confidence >= 0.75 ? mdiCheck : mdiGestureTap}
            onClick={() => onMark(marked === id ? null : id)}
          >
            {t(`phrase.${id}`)}
          </Chip>
        ))}
      </div>
    </section>
  );
}

const HOLD_MS = 20_000;
const suggested: StringKey[] = ["question.conscious", "question.breathing", "question.withHim"];

export function Conversation({ incident, as }: { incident: Incident; as: "dispatcher" | "caregiver" }) {
  const { t } = useLang();
  const { ask, now, demo } = useStore();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [unsent, setUnsent] = useState(false);
  const id = useId();
  const open = incident.status !== "closed" && incident.status !== "falseAlarm";
  const last = incident.messages.at(-1);
  const waiting = open && (last?.from === "dispatcher" || last?.from === "caregiver");
  // One question at a time, but someone who does not answer must not block the next one.
  const held = busy || (waiting && now - Date.parse(last!.at) < HOLD_MS);
  const send = async (question: string) => {
    if (!question.trim() || held) return;
    setBusy(true);
    const sent = await ask(incident.id, question.trim(), as);
    setBusy(false);
    setUnsent(!sent);
    if (sent) setText("");
  };
  return (
    <section>
      <SectionTitle>{t("active.conversation")}</SectionTitle>
      <div aria-live="polite">
        <Rows>
          {incident.messages.length === 0 && (
            <RowItem>
              <p className="text-secondary">{t("web.noMessages")}</p>
            </RowItem>
          )}
          {incident.messages.map((m, i) => (
            <RowItem key={i}>
              <p className="flex justify-between gap-3 text-secondary">
                <span className="font-semibold">
                  {m.from === "user" ? firstNameOf(incident) : m.from === "app" ? t("app.name") : t(`active.${m.from}`)}
                </span>
                <Mono>{clock(m.at)}</Mono>
              </p>
              <p className={m.from === "user" ? "text-large font-bold" : "text-large"}>{m.text}</p>
              {m.from === "user" && <p className="text-caption text-secondary">{t("web.byTap")}</p>}
            </RowItem>
          ))}
          {waiting && (
            <RowItem>
              <p className="font-semibold text-info">{t(demo ? "web.waiting" : last.received ? "web.received" : "web.notReceived")}</p>
            </RowItem>
          )}
        </Rows>
      </div>
      {open && (
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <div className="flex flex-wrap gap-3">
            {suggested.map((key) => (
              <Chip key={key} disabled={held} onClick={() => send(t(key))}>
                {t(key)}
              </Chip>
            ))}
          </div>
          <Field id={id} label={t("web.ask")} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
          <Button type="submit" variant="neutral" disabled={held || !text.trim()}>
            {t("web.askSend")}
          </Button>
          {unsent && <NotSent />}
        </form>
      )}
    </section>
  );
}

/** "Sent" for a message, "answered" for a call, "opened" for the page: none of them says more than is known. */
const eventKey = (kind: TimelineEvent["kind"], channel?: TimelineEvent["channel"]): StringKey =>
  kind !== "delivered" ? `event.${kind}` : channel === "caregiverCall" ? "event.answered" : channel === "incidentPage" ? "event.page" : "event.delivered";

export function useEventText(incident: Incident) {
  const { t } = useLang();
  const number = useNumber()(incident);
  return (first: string, { kind, channel, name, pretend }: TimelineEvent) =>
    kind === "taken"
      ? t("event.taken", { name: name ?? "" })
      : kind === "acknowledged" && name
      ? t(pretend ? "event.goingPretend" : "event.goingName", { name })
      : pretend && channel
        ? `${t(`channel.${channel}`, { number, name: name ?? first })}: ${t("status.pretend")}`
      : t(eventKey(kind, channel), channel && { channel: t(`channel.${channel}`, { number, name: name ?? first }) });
}

export function Timeline({ incident }: { incident: Incident }) {
  const { t } = useLang();
  const say = useEventText(incident);
  return (
    <section>
      <SectionTitle>{t("web.timeline")}</SectionTitle>
      <Rows>
        {incident.timeline.map((event, i) => (
          <RowItem key={i}>
            <p className="flex gap-4">
              <Mono className="text-secondary">{clock(event.at)}</Mono>
              <span className="font-semibold">{say(incident.report.contacts_notified[0] ?? "", event)}</span>
            </p>
          </RowItem>
        ))}
      </Rows>
    </section>
  );
}

/** A known fact, or the word "Unknown" with its own mark, so what is missing is as easy to see. */
export function Fact({ value }: { value: string | null }) {
  const { t } = useLang();
  return value ? (
    <span className="font-semibold">{value}</span>
  ) : (
    <span className="inline-flex items-center gap-2 text-secondary">
      <Icon path={mdiHelpCircleOutline} size={20} />
      {t("web.unknown")}
    </span>
  );
}

