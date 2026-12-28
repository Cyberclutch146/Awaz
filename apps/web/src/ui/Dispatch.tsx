"use client";
import type { Incident, PhraseId, PictureId, Report, StringKey } from "@awaz/shared";
import { mdiAlertCircle, mdiCheckCircle, mdiCloseCircle, mdiInformationOutline, mdiWifiOff } from "@mdi/js";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { LangSwitch, useLang } from "../state/Lang";
import { LiveQueueStore, signIn } from "../state/LiveStore";
import { API_URL, clock, isReal, useStore } from "../state/Store";
import { Button, Field, HillStill, Icon, Mono, Pictogram } from "./index";
import { IncidentMap } from "./IncidentMap";
import { Conversation, Coordinates, Fact, firstNameOf, HeardStrip, messageOf, MessageSign, NotSent, PhoneQuiet, Timeline, useWhat } from "./Report";

const picture: Record<Report["emergency"]["category"], PictureId> = {
  medical: "chest_pain", fire: "fire", crime: "police", accident: "accident", other: "help", unknown: "help",
};
const look: Record<Incident["status"], { icon: string; tone: string }> = {
  active: { icon: mdiAlertCircle, tone: "text-warn" },
  sending: { icon: mdiAlertCircle, tone: "text-warn" },
  retrying: { icon: mdiAlertCircle, tone: "text-warn" },
  closed: { icon: mdiCheckCircle, tone: "text-ok" },
  falseAlarm: { icon: mdiCloseCircle, tone: "text-secondary" },
};

/** The session stays in this tab's memory: closing it, or loading it again, asks for the password again. */
export function DispatchConsole() {
  const { t } = useLang();
  const [secret, setSecret] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<StringKey | null>(null);
  const refused = useCallback(() => {
    setSecret("");
    setWrong("dispatch.wrong");
  }, []);
  if (!API_URL) return <Console />;
  if (secret) {
    return (
      <LiveQueueStore secret={secret} onRefused={refused} onSignOut={() => setSecret("")}>
        <Console />
      </LiveQueueStore>
    );
  }
  const submit = async () => {
    setBusy(true);
    setWrong(null);
    const answer = await signIn(name.trim(), password);
    setBusy(false);
    setPassword("");
    if ("secret" in answer) setSecret(answer.secret);
    else setWrong(answer.trouble === "refused" ? "dispatch.wrong" : answer.trouble === "busy" ? "dispatch.tooOften" : "web.offline");
  };
  return (
    <main className="mx-auto flex max-w-[420px] flex-col gap-4 p-5">
      <LangSwitch />
      <h1 className="text-headline font-bold">{t("dispatch.title")}</h1>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field id="name" autoComplete="username" label={t("dispatch.name")} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <Field id="password" type="password" autoComplete="current-password" label={t("dispatch.password")} value={password} aria-describedby={wrong ? "wrong" : undefined} onChange={(e) => setPassword(e.target.value)} />
        {wrong && (
          <p id="wrong" role="alert" className="font-semibold text-warn">
            {t(wrong)}
          </p>
        )}
        <Button type="submit" disabled={busy || !name.trim() || !password}>
          {t("dispatch.signIn")}
        </Button>
      </form>
    </main>
  );
}

/** What a dispatcher does with an incident. Ending it takes a second press. */
function Deal({ incident }: { incident: Incident }) {
  const { t } = useLang();
  const { take, close } = useStore();
  const [closing, setClosing] = useState(false);
  const [unsent, setUnsent] = useState(false);
  const attempt = async (work?: Promise<boolean>) => setUnsent(!(await work));
  if (incident.status === "closed" || incident.status === "falseAlarm") return null;
  return (
    <section className="flex flex-col gap-3">
      {closing ? (
        <>
          <h2 className="text-large font-bold">{t("web.closeTitle", { name: firstNameOf(incident) })}</h2>
          <Button onClick={() => setClosing(false)}>{t("web.closeNo")}</Button>
          <div className="flex gap-3">
            <Button variant="neutral" className="flex-1" onClick={() => attempt(close(incident.id))}>
              {t("web.closeYes")}
            </Button>
            <Button variant="neutral" className="flex-1" onClick={() => attempt(close(incident.id, true))}>
              {t("dispatch.falseAlarm")}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex items-center gap-3">
          {incident.takenBy ? (
            <p role="status" className="flex flex-1 items-center gap-2 font-semibold">
              <Icon path={mdiCheckCircle} className="text-ok" />
              {t("dispatch.takenBy", { name: incident.takenBy })}
            </p>
          ) : (
            <Button className="flex-1" onClick={() => attempt(take?.(incident.id))}>
              {t("dispatch.take")}
            </Button>
          )}
          <Button variant="neutral" onClick={() => setClosing(true)}>
            {t("dispatch.close")}
          </Button>
        </div>
      )}
      {unsent && <NotSent />}
    </section>
  );
}

function Console() {
  const { t } = useLang();
  const { incidents, demo, trouble, signOut } = useStore();
  const what = useWhat();
  // On the real site a test must be told from an emergency at a glance, and never stand above one.
  const isTest = (i: Incident) => !demo && isReal() && !isReal(i);
  const queue = [...incidents].sort((a, b) => Number(isTest(a)) - Number(isTest(b)) || Date.parse(b.report.created_at) - Date.parse(a.report.created_at));
  const [picked, setSelected] = useState<string>();
  // A new incident never takes the screen away from the one being read.
  const [first, setFirst] = useState(queue[0]?.id);
  if (!first && queue[0]) setFirst(queue[0].id);
  const current = queue.find((i) => i.id === (picked ?? first)) ?? queue[0];
  const selected = current?.id;
  const active = queue.filter((i) => !isTest(i) && i.status !== "closed" && i.status !== "falseAlarm").length;
  useEffect(() => {
    document.title = active ? `(${active}) Awaz` : "Awaz";
    return () => {
      document.title = "Awaz";
    };
  }, [active]);
  const rows = useRef<Record<string, HTMLButtonElement | null>>({});

  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = queue[Math.min(queue.length - 1, Math.max(0, queue.findIndex((i) => i.id === selected) + step))];
    setSelected(next.id);
    rows.current[next.id]?.focus();
  };

  return (
    <>
      <p className="p-5 text-title min-[1280px]:hidden">{t("dispatch.wide")}</p>
      <div className="hidden h-dvh flex-col min-[1280px]:flex">
        <header className="flex h-14 shrink-0 items-center gap-6 bg-surface px-5">
          <h1 className="text-large font-bold">{t("dispatch.title")}</h1>
          <p role="status" className="rounded-control bg-lamp px-3 py-1 font-bold text-on-lamp">{t("dispatch.count", { count: active })}</p>
          <p className="flex flex-1 items-center gap-2 text-caption font-semibold text-secondary">
            <Icon path={trouble ? mdiWifiOff : mdiInformationOutline} size={18} />
            {trouble ? t("web.offline") : what()}
          </p>
          <LangSwitch />
          {signOut && (
            <button type="button" className="min-h-12 px-3 font-semibold underline underline-offset-4" onClick={signOut}>
              {t("dispatch.signOut")}
            </button>
          )}
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-[320px_minmax(0,1fr)_400px]">
          <nav aria-label={t("dispatch.queue")} className="overflow-y-auto p-3" onKeyDown={onKeyDown}>
            {queue.length === 0 && (
              <div className="flex flex-col gap-3">
                <HillStill />
                <p className="text-large">{t("dispatch.empty")}</p>
              </div>
            )}
            {queue.map((i) => (
              <button
                key={i.id}
                ref={(el) => {
                  rows.current[i.id] = el;
                }}
                type="button"
                aria-current={i.id === selected ? "true" : undefined}
                // One stop for Tab; the arrows move inside the list.
                tabIndex={i.id === selected ? 0 : -1}
                onClick={() => setSelected(i.id)}
                className={`mb-1 flex min-h-16 w-full items-center gap-3 rounded-control border-2 px-3 text-left ${i.id === selected ? "border-ink bg-surface" : "border-transparent"}`}
              >
                <Pictogram name={picture[i.report.emergency.category]} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2">
                    <b className="font-bold">{t(`category.${i.report.emergency.category}`)}</b>
                    <Mono className="text-caption text-secondary">{clock(i.report.created_at)}</Mono>
                  </span>
                  <span className="flex justify-between gap-2 text-caption">
                    <span>{isTest(i) ? t("dispatch.test") : i.report.person.name}</span>
                    <span className={`flex items-center gap-1 font-semibold whitespace-nowrap ${look[i.status].tone}`}>
                      <Icon path={look[i.status].icon} size={16} />
                      {i.takenBy && i.status === "active" ? t("dispatch.takenBy", { name: i.takenBy }) : t(`web.${i.status}`)}
                    </span>
                  </span>
                </span>
              </button>
            ))}
          </nav>
          {current && <ReportPanel key={current.id} incident={current} />}
          {current && (
            <aside className="flex flex-col gap-6 overflow-y-auto p-5">
              <Deal key={`deal ${current.id}`} incident={current} />
              <Conversation key={current.id} incident={current} as="dispatcher" />
              <Timeline incident={current} />
            </aside>
          )}
        </div>
      </div>
    </>
  );
}

function ReportPanel({ incident }: { incident: Incident }) {
  const { demo } = useStore();
  const { t, locale } = useLang();
  const [marked, setMarked] = useState<PhraseId | null>(null);
  const { report } = incident;
  const { person, emergency, location, medical } = report;
  const { lines, ids, sentBy } = messageOf(incident, locale);
  const yesNo = (v: "yes" | "no" | "unknown") => (v === "unknown" ? null : t(`action.${v}`));
  const said = report.evidence.map((e) => t(`phrase.${e.phrase_id}`)).join(", ");
  const category = emergency.category === "unknown" ? "" : t(`category.${emergency.category}`);

  const fields: [StringKey, string | null][] = [
    ["dispatch.who", [person.name, person.age, person.sex === "unknown" ? "" : t(`profile.${person.sex}`)].filter(Boolean).join(", ") || null],
    ["dispatch.what", [...new Set([category, said])].filter(Boolean).join(": ") || null],
    ["dispatch.where", location.address_hint],
    ["dispatch.conscious", yesNo(emergency.conscious)],
    ["dispatch.breathing", emergency.breathing === "unknown" ? null : t(`dispatch.breathing.${emergency.breathing}`)],
    ["dispatch.bleeding", yesNo(emergency.bleeding)],
    ["dispatch.alone", yesNo(emergency.alone)],
    ["dispatch.danger", yesNo(emergency.danger_present)],
    ["dispatch.medical", [...medical.conditions, ...medical.medications, ...medical.allergies, medical.blood_group, medical.notes].filter(Boolean).join(", ") || null],
  ];

  return (
    <main className="flex flex-col gap-5 overflow-y-auto border-x-2 border-hairline p-5">
      {!demo && isReal() && !isReal(incident) && (
        <p role="status" className="flex items-center gap-3 rounded-card bg-lamp p-4 font-bold text-on-lamp">
          <Icon path={mdiInformationOutline} className="shrink-0" />
          {t("web.testReport")}
        </p>
      )}
      <PhoneQuiet incident={incident} />
      <MessageSign lines={lines} ids={ids} marked={marked} />
      <HeardStrip incident={incident} marked={marked} onMark={setMarked} />
      <dl className="shrink-0 overflow-hidden rounded-card bg-surface">
        {fields.map(([key, value]) => (
          <div key={key} className="flex min-h-9 items-center border-b-2 border-bg px-4 py-1 last:border-b-0">
            <dt className="w-36 shrink-0 text-muted">{t(key)}</dt>
            <dd className="flex-1">
              <Fact value={value} />
            </dd>
          </div>
        ))}
      </dl>
      <div>
        <IncidentMap location={location} className="h-56" />
        <p className="mt-2 text-caption text-secondary">
          <Coordinates incident={incident} />
        </p>
      </div>
      <p className="text-caption text-secondary">{sentBy}</p>
    </main>
  );
}
