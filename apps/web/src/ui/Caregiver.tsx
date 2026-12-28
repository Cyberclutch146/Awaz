"use client";
import { isLinkToken, type Incident, type PhraseId, type StringKey } from "@awaz/shared";
import { mdiAlertCircle, mdiCheckCircle, mdiCloseCircle, mdiPhone, mdiWalk } from "@mdi/js";
import { useState } from "react";
import { LangSwitch, useLang } from "../state/Lang";
import { LiveIncidentStore } from "../state/LiveStore";
import { API_URL, clock, isReal, useStore } from "../state/Store";
import { CaregiverLoading } from "./Loading";
import { Button, Card, Field, HillStill, Icon, Mono, RowItem, Rows, SectionTitle } from "./index";
import { IncidentMap } from "./IncidentMap";
import { Conversation, Coordinates, Fact, firstNameOf, HeardStrip, messageOf, MessageSign, NotSent, PhoneQuiet, Timeline, TopLine, useNumber } from "./Report";

const Page = ({ incident, children }: { incident?: Incident; children: React.ReactNode }) => {
  return (
    <>
      <TopLine incident={incident} />
      <main className="mx-auto flex max-w-[560px] flex-col gap-6 px-5 pt-3 pb-12">{children}</main>
    </>
  );
};

/** The demo's incidents have short names; a real link is 22 letters long. */
export const CaregiverPage = ({ token }: { token: string }) =>
  API_URL && isLinkToken(token) ? (
    <LiveIncidentStore key={token} token={token}>
      <Found token={token} />
    </LiveIncidentStore>
  ) : (
    <Found token={token} />
  );

function Found({ token }: { token: string }) {
  const { t } = useLang();
  const { incidents, trouble } = useStore();
  const incident = incidents.find((i) => i.id === token);
  const expired = token === "expired" || trouble === "expired";
  if (incident && !expired) return <IncidentPage incident={incident} />;
  if (trouble === undefined || trouble === "offline" || trouble === "busy") return <CaregiverLoading trouble={trouble && t("web.offline")} />;
  return (
    <Page>
      <LangSwitch />
      <HillStill />
      <p className="text-title">{t(expired ? "web.expired" : "web.notFound")}</p>
    </Page>
  );
}

function IncidentPage({ incident }: { incident: Incident }) {
  const { t, locale } = useLang();
  const { now, acknowledge, close, me } = useStore();
  const [myName, setMyName] = useState("");
  const [marked, setMarked] = useState<PhraseId | null>(null);
  const number = useNumber();
  const [calling, setCalling] = useState(false);
  const [closing, setClosing] = useState(false);
  const [unsent, setUnsent] = useState(false);
  const attempt = async (work: Promise<boolean>) => setUnsent(!(await work));
  const { report, status } = incident;
  const { lines, ids, profile, sentBy } = messageOf(incident, locale);
  const name = firstNameOf(incident);
  const over = status === "closed" || status === "falseAlarm";
  const helpers = incident.timeline.filter((e) => e.kind === "acknowledged");
  const going = helpers.find((e) => me && e.helper === me);
  const others = helpers.filter((e) => e !== going);
  const minutes = Math.max(0, Math.floor((now - Date.parse(report.created_at)) / 60_000));
  const { conditions, medications, allergies, blood_group, notes } = report.medical;

  return (
    <Page incident={incident}>
      <header className="flex flex-col gap-1">
        <LangSwitch />
        <h1 className="flex items-center gap-3 text-headline font-bold">
          <Icon
            path={status === "closed" ? mdiCheckCircle : over ? mdiCloseCircle : mdiAlertCircle}
            size={40}
            className={status === "closed" ? "text-ok" : over ? "text-secondary" : "text-warn"}
          />
          {over ? t(`web.${status}`) : t("web.needsHelp", { name })}
        </h1>
        <p className="text-secondary">
          {!over && <b className="font-semibold">{t(`web.${status}`)}. </b>}
          {t("web.started", { time: "" })}
          <Mono>{clock(report.created_at)}</Mono>
          {!over && <>, {t("web.minutesAgo", { minutes })}</>}
        </p>
        {over && <p className="text-large">{t(status === "closed" ? "web.wasClosed" : "web.wasFalse", { name })}</p>}
      </header>

      <PhoneQuiet incident={incident} />
      <MessageSign big lines={lines} ids={ids} marked={marked} />

      {!over && (
        <div className="flex flex-col gap-3">
          <Button big icon={mdiPhone} aria-expanded={calling} onClick={() => setCalling(!calling)}>
            {t("web.call", { number: number(incident) })}
          </Button>
          {calling && (
            <Card className="flex flex-col gap-3">
              <h2 className="text-title font-bold">{t("web.callTitle")}</h2>
              {[...lines.map((l) => l.text), ...profile, sentBy].map((text) => (
                <p key={text} className="text-title">
                  {text}
                </p>
              ))}
              <p className="text-secondary">{isReal(incident) ? t("web.callNoteReal", { name }) : t("web.callNote", { number: number(incident) })}</p>
              <Button variant="neutral" onClick={() => setCalling(false)}>
                {t("action.close")}
              </Button>
            </Card>
          )}
          {others.map((e, i) => (
            <p key={i} role="status" className="flex min-h-14 items-center gap-3 text-large font-semibold">
              <Icon path={mdiCheckCircle} className="text-ok" />
              {e.name ? t(e.pretend ? "event.goingPretend" : "event.goingName", { name: e.name }) : t("event.acknowledged")}
            </p>
          ))}
          {going ? (
            <p role="status" className="flex min-h-14 items-center gap-3 text-large font-semibold">
              <Icon path={mdiCheckCircle} className="text-ok" />
              {t("web.youGoing", { time: clock(going.at) })}
            </p>
          ) : (
            <>
              <Button variant="neutral" icon={mdiWalk} onClick={() => attempt(acknowledge(incident.id, myName.trim()))}>
                {t("web.going")}
              </Button>
              <Field id="my-name" label={t("web.yourName")} value={myName} maxLength={60} autoComplete="given-name" onChange={(e) => setMyName(e.target.value)} />
            </>
          )}
          {unsent && <NotSent />}
        </div>
      )}

      <section>
        <SectionTitle>{t("web.where")}</SectionTitle>
        <IncidentMap location={report.location} />
        <p className="mt-3 text-large font-semibold">{report.location.address_hint}</p>
        <p className="text-secondary">
          <Coordinates incident={incident} />
        </p>
      </section>

      <HeardStrip incident={incident} marked={marked} onMark={setMarked} />

      <section>
        <SectionTitle>{t("web.medical")}</SectionTitle>
        <Rows>
          {(
            [
              ["medical.conditions", conditions.join(", ")],
              ["medical.medicines", medications.join(", ")],
              ["medical.allergies", allergies.join(", ")],
              ["medical.blood", blood_group],
              ...(notes ? [["medical.notes", notes] as [StringKey, string]] : []),
            ] as const
          ).map(([key, value]) => (
            <RowItem key={key}>
              <p className="text-secondary">{t(key)}</p>
              <p className="text-large">
                <Fact value={value || null} />
              </p>
            </RowItem>
          ))}
        </Rows>
      </section>

      <Conversation incident={incident} as="caregiver" />
      <Timeline incident={incident} />

      {!over &&
        (closing ? (
          <Card className="flex flex-col gap-3">
            <h2 className="text-title font-bold">{t("web.closeTitle", { name })}</h2>
            <Button onClick={() => setClosing(false)}>{t("web.closeNo")}</Button>
            <Button variant="neutral" onClick={() => attempt(close(incident.id))}>
              {t("web.closeYes")}
            </Button>
            {unsent && <NotSent />}
          </Card>
        ) : (
          <Button variant="neutral" onClick={() => setClosing(true)}>
            {t("web.close")}
          </Button>
        ))}
    </Page>
  );
}
