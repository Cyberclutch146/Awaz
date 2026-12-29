// Everything the app knows. Kept on the phone, and loaded before the first screen is drawn.
import {
  createRinger, deliveryPresets, pause, eventsTo, fillReport, followUpText, fullNumber, incidentReducer, incidents, inIncident, initialMachine, phrases, t as translate, practiceQuestions, profile, relayScript, smsText,
  type AloneAnswer, type ChannelAttempt, type DeliveryPresetId, type Fix, type IncidentEvent, type IncidentState, type Locale,
  type Machine, type MedicalCard, type Message, type Ears, type FollowUp, type Helper, type PhraseId, type RegionId, type ReplyWent, type Report, type Ringing, type ScenarioId, type StringKey,
} from '@awaz/shared';
import { createContext, use, useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { CONNECTED, REAL_112, SIMULATED_112, WEB_URL } from '../lib/config';
import { stayAwake } from '../lib/awake';
import { load, save } from '../lib/db';
import { newToken } from '../lib/ids';
import { useLocation, worthTelling } from '../lib/location';
import { office, operator } from '../lib/office';
import { erasePages, finishErasing, pagesToErase, rememberPage } from '../lib/pages';
import { usePermissions, type Allowance } from '../lib/permissions';
import { ableToRing, canSendByHand, inCall, openEmergencyCall, ring, simCall } from '../lib/sms';
import { canRecognise, dropPhrase, eraseEverything, forgetSaid, learnFrom, loadVoice, TAKES, useEnrolment, type Enrolment, type OwnId } from '../speech/voice';
import { useLocale } from '../theme/LocaleProvider';
import { useCode } from './useCode';
import { useSilence } from './useSilence';

// JUMP is the dev panel's; OPT_IN follows the no-response setting.
type Action = IncidentEvent | { type: 'JUMP'; to: IncidentState } | { type: 'OPT_IN'; on: boolean };

const reducer = (machine: Machine, action: Action): Machine => {
  if (action.type === 'JUMP') {
    return __DEV__ ? eventsTo[action.to].reduce(incidentReducer, initialMachine(machine.noResponseOptIn)) : machine;
  }
  if (action.type === 'OPT_IN') return { ...machine, noResponseOptIn: action.on };
  return incidentReducer(machine, action);
};

export type Sex = 'male' | 'female' | 'other' | 'noSay';
export type Person = { name: string; age: string; sex: Sex | null; address: string; languages: Locale[] };
export type Contact = { id: string; name: string; relation: string; phone: string; language: Locale };
/** The doctor's name stays on the phone: nobody who gets the message needs it. */
export type Medical = MedicalCard & { doctor: string };
export const MAX_CONTACTS = 5;

const nobody: Person = { name: '', age: '', sex: null, address: '', languages: [] };
const noMedical: Medical = { conditions: '', medicines: '', allergies: '', blood: '', doctor: '', notes: '' };

const arun = {
  person: profile.me as Person,
  contacts: [{ id: 'c1', name: profile.contacts[0].name, relation: 'Daughter', phone: profile.contacts[0].phone, language: 'bn' as Locale }],
  medical: { ...noMedical, ...profile.medical },
};

const allEnrolled: Enrolment = Object.fromEntries(phrases.map((p) => [p.id, { takes: TAKES }]));

export type PastIncident = {
  id: string;
  at: string;
  status: 'active' | 'closed' | 'falseAlarm';
  report: Report;
  channels: ChannelAttempt[];
  messages: Message[];
};

const pastFixtures: PastIncident[] = incidents
  .filter((i) => i.status === 'closed' || i.status === 'falseAlarm')
  .map((i) => ({
    id: i.id,
    at: i.report.created_at,
    status: i.status as 'closed' | 'falseAlarm',
    report: i.report,
    channels: i.channels,
    messages: i.messages,
  }));

const noConsent = { voice: false, health: false, location: false, sending: false };

/** How long a silence ends a phrase. Slow speech stops and starts, so the usual one is long. */
export const PAUSES = { short: 1100, normal: 2000, long: 3000 };

export const defaultSettings = {
  /** Opens the dialer with the emergency number after sending. */
  callToo: false,
  /** Rings the contacts one after another. */
  callContacts: true,
  /** Reads the message out during those calls. */
  sayInCall: true,
  quiet: false,
  pause: 'normal' as keyof typeof PAUSES,
  region: null as RegionId | null,
  timer: false,
  timerSeconds: 60,
  rate: 'normal' as 'slow' | 'normal' | 'fast',
  ask: 'normal' as 'more' | 'normal' | 'less',
};

/** A phrase the person typed themselves, sent as an answer exactly as it is (D60). */
export type OwnPhrase = { id: OwnId; text: string };
export const MAX_OWN = 12;

/** What is kept between runs. Recordings are kept apart, in `speech/voice.ts`. */
type Saved = {
  onboarded: boolean;
  person: Person;
  contacts: Contact[];
  medical: Medical;
  consent: typeof noConsent;
  settings: typeof defaultSettings;
  own: OwnPhrase[];
  /** From the operator, for the live page (D67). */
  code: string;
  history: PastIncident[];
};
const blank: Saved = {
  onboarded: false, person: nobody, contacts: [], medical: noMedical, consent: noConsent, settings: defaultSettings, own: [], code: '', history: [],
};
// Development starts past onboarding, as the fictional Arun Mukherjee, until "Delete everything". Nothing else ever does.
const example: Saved = {
  ...blank, ...arun, onboarded: true, history: pastFixtures,
  consent: { voice: true, health: true, location: true, sending: true },
};
const MAX_HISTORY = 50;
const firstOf = (c: Contact) => c.name.trim().split(/\s+/)[0];
const OTHER_APP_MS = 20_000;
/** Resolves when Awaz is on screen and the phone is in no call, so that nothing Awaz starts puts a call to 112 on hold. */
const free = async (signal: AbortSignal) => {
  await onScreen(signal);
  const since = Date.now();
  // A call inside another app holds it back only for a while. Some apps never let go of the sound.
  while (!signal.aborted && inCall() && (simCall() || Date.now() - since < OTHER_APP_MS)) {
    await pause(1500, signal);
    await onScreen(signal);
  }
};
/** Resolves when Awaz is what the person sees. */
const onScreen = (signal: AbortSignal) =>
  new Promise<void>((done) => {
    if (AppState.currentState === 'active' || signal.aborted) return done();
    const end = () => {
      change.remove();
      signal.removeEventListener('abort', end);
      done();
    };
    const change = AppState.addEventListener('change', (state) => state === 'active' && end());
    signal.addEventListener('abort', end);
  });

const noFacts = (): Report['medical'] => ({ shared: false, conditions: [], medications: [], allergies: [], blood_group: '', notes: '' });
const secondsSince = (at: number) => Math.round((Date.now() - at) / 1000);

/** The incident on screen, as it is kept in case the phone closes the app. */
type Running = { machine: Machine; id: string | null; helpers: Helper[]; byHand: Reached[] };
/** Someone the person wrote to themselves, from the phone's own messages. */
export type Reached = { to: string; name: string | null };

const begin = () => {
  loadVoice();
  const saved = load<Partial<Saved>>('state');
  const isExample = __DEV__ && !saved;
  const state = { ...(isExample ? example : blank), ...saved };
  // Settings kept by an older version lack the newer ones.
  return { isExample, state: { ...state, settings: { ...defaultSettings, ...state.settings } }, running: load<Running>('incident') };
};

function useAppValue() {
  const { t } = useLocale();
  const [start0] = useState(begin);
  const [isExample, setExample] = useState(start0.isExample);
  // An incident that was running when the phone closed the app is still running.
  const [machine, dispatch] = useReducer(reducer, start0, (s) => s.running?.machine ?? initialMachine(s.state.settings.timer));
  const [onboarded, setOnboarded] = useState(start0.state.onboarded);
  const [person, setPerson] = useState(start0.state.person);
  const [contacts, setContacts] = useState(start0.state.contacts);
  const [medical, setMedical] = useState(start0.state.medical);
  const [consent, setConsent] = useState(start0.state.consent);
  const permissions = usePermissions();
  const recorded = useEnrolment();
  // The example person has a scripted voice, until someone records a real one.
  const scripted = isExample && !Object.keys(recorded).length;
  const enrolment = scripted ? allEnrolled : recorded;
  const [settings, setSettings] = useState(start0.state.settings);
  const [own, setOwn] = useState(start0.state.own);
  const [code, setCode] = useState(start0.state.code);
  const { codeWorks, checkCode, hasPage } = useCode(code);
  const [history, setHistory] = useState(start0.state.history);

  const [practice, setPractice] = useState(false);
  const [practiceResult, setPracticeResult] = useState<{ seconds: number | null }>();
  const [startedAt, setStartedAt] = useState(0);
  /** The sent incident, or null for practice and for the scripted deliveries. */
  const [incidentId, setIncidentId] = useState(start0.running?.id ?? null);
  /** Who said they are coming. */
  const [helpers, setHelpers] = useState<Helper[]>(start0.running?.helpers ?? []);
  const [byHand, setByHand] = useState(start0.running?.byHand ?? []);
  /** Everyone who got the message has got its end too. */
  const [allTold, setAllTold] = useState(true);

  const underWay = machine.state !== 'idle' && machine.state !== 'closed' && machine.state !== 'falseAlarm' && machine.state !== 'cancelled';
  const found = useLocation(underWay && !isExample && consent.location);
  // The example person lives at a made-up place.
  const fix: Fix | null = isExample ? profile.fix : consent.location ? found.place : null;
  /** What the dev panel will fake next. */
  const [fake, setFake] = useState<{ scenario: ScenarioId; preset: DeliveryPresetId }>({
    scenario: 'clear',
    preset: 'allDelivered',
  });

  // The fake delivery. It lives here and not on a screen, because going back to home must not stop it.
  const [run, setRun] = useState<{ n: number; preset: DeliveryPresetId; caregiver: boolean }>();
  useEffect(() => {
    if (!run) return;
    const ids = deliveryPresets[run.preset]
      // With nobody in the contacts there is no caregiver to try.
      .filter(({ attempt }) => run.caregiver || !attempt.channel.startsWith('caregiver'))
      .map(({ afterMs, attempt }) => setTimeout(() => dispatch({ type: 'CHANNEL_UPDATE', attempt }), afterMs));
    return () => ids.forEach(clearTimeout);
  }, [run]);

  const deliver = (preset: DeliveryPresetId) => setRun({ n: Date.now(), preset, caregiver: contacts.length > 0 });

  /** An incident with real messages in it. A practice run never stands in the way of SOS. */
  const live = inIncident(machine.state) && !practice;

  const endPractice = () => {
    dispatch({ type: 'FALSE_ALARM' });
    dispatch({ type: 'RESET' });
    setRun(undefined);
    setPractice(false);
  };

  const start = (pictures: boolean, asPractice: boolean) => {
    if (live) return; // Nothing may turn it into practice, or start over it.
    if (practice) endPractice();
    dispatch({ type: 'CANCEL' }); // An unsent report is dropped (D15). Ignored in every other state.
    dispatch({ type: 'RESET' }); // Clears a finished incident; ignored otherwise.
    dispatch({ type: 'SOS_PRESSED' });
    if (pictures) dispatch({ type: 'SHOW_GRID' });
    pending.current = { alone: 'unknown', pictures: [] };
    setPractice(asPractice);
    setStartedAt(Date.now());
  };

  /** What would be sent right now: the same report the confirm screen shows, line for line. */
  const draft = (alone: AloneAnswer, id = 'draft') =>
    fillReport({
      id: `inc_${id}`,
      at: new Date().toISOString(),
      said: machine.chosen,
      alone,
      me: person,
      medical: consent.health ? medical : null,
      fix,
      contacts: contacts.map(firstOf),
      url: hasPage && WEB_URL && id !== 'draft' ? `${WEB_URL}/i/${id}` : '',
    });

  /** Nothing is said aloud unless a button asks for it: someone may be listening. */
  const quiet = settings.quiet || machine.chosen.some((c) => c.phraseId === 'danger' || c.phraseId === 'thief');

  const words = useRef(t);
  /** For what happens later, outside of a render. */
  const now = useRef({ settings, quiet, report: machine.report });
  useEffect(() => {
    words.current = t;
    now.current = { settings, quiet, report: machine.report };
  });

  // Calls from this phone's SIM, when no server makes them.
  const [ringing, setRinging] = useState<Ringing | null>(null);
  // The ref is read when a call starts, never while drawing.
  // eslint-disable-next-line react-hooks/refs
  const [ringer] = useState(() =>
    createRinger({
      able: ableToRing,
      call: (c) => {
        const { settings: s, quiet: q, report: r } = now.current;
        return ring(c.phone, s.sayInCall && !q && r ? relayScript(c.language as Locale, r, false) : '', `${c.language}-IN`);
      },
      front: free,
      show: setRinging,
      tell: (attempt) => dispatch({ type: 'CHANNEL_UPDATE', attempt }),
    }),
  );
  /** The phone's dialer opens with the number in it. Whether the person calls, and who answers, the phone does not say. */
  const callEmergency = () =>
    openEmergencyCall(now.current.settings.region).then(
      (how) => dispatch({ type: 'CHANNEL_UPDATE', attempt: { channel: 'call112', status: 'sending', ...(how === 'pretend' && { pretend: true }) } }),
      () => dispatch({ type: 'CHANNEL_UPDATE', attempt: { channel: 'call112', status: 'failed' } }),
    );
  const [ears] = useState((): Ears => {
    let called = false;
    return {
      onChannel: (attempt) => {
        dispatch({ type: 'CHANNEL_UPDATE', attempt });
        if (attempt.channel === 'sms112' && attempt.status === 'queued') called = false;
        // The call fills the screen, so the message goes first. If that is stuck, the call does not wait for it.
        if (called || !now.current.settings.callToo || attempt.channel !== 'sms112' || attempt.status === 'queued' || attempt.status === 'sending') return;
        called = true;
        callEmergency();
      },
      onRing: (calls) => ringer.start(calls),
      // Somebody has answered, so nobody else is rung.
      onQuestion: (message) => {
        ringer.end();
        dispatch({ type: 'QUESTION_RECEIVED', message });
      },
      onHelper: (helper) => {
        ringer.end();
        setHelpers((list) => (list.some((h) => h.name === helper.name) ? list : [...list, helper]));
      },
      onTaken: () => dispatch({ type: 'REPLY', message: { from: 'app', text: words.current('active.taken'), at: new Date().toISOString() } }),
      onPageClosed: () =>
        dispatch({ type: 'REPLY', message: { from: 'app', text: words.current('active.pageClosed'), at: new Date().toISOString() } }),
      onAllTold: () => setAllTold(true),
    };
  });

  const post = (id: string, report: Report) => {
    const key = newToken() + newToken();
    if (hasPage) rememberPage(id, key);
    office.send(
      {
        id,
        key,
        report,
        calls: !settings.callContacts ? [] : contacts.map((c) => ({
          token: newToken(), name: firstOf(c).slice(0, 120), phone: fullNumber(c.phone) ?? '', language: c.language,
          script: relayScript(c.language, report).slice(0, 2000),
          // If this phone cannot write to them. Without the medical card: it would pass through a phone company (D54).
          texts: { first: smsText(c.language, { ...report, medical: noFacts() }).slice(0, 1600), ok: followUpText(c.language, 'ok', report), falseAlarm: followUpText(c.language, 'falseAlarm', report) },
        })),
        readers: [
          // A release sends nothing there by itself. It offers a message by hand, where the state takes them.
          ...(!REAL_112 || canSendByHand('', null, settings.region)
            ? [{ to: REAL_112 ? '' : SIMULATED_112, name: null, first: smsText('en', report), state: 'waiting' as const, then: [] }]
            : []),
          ...contacts.map((c) => ({ to: c.phone, name: firstOf(c), first: smsText(c.language, report), state: 'waiting' as const, then: [] })),
        ],
        page: hasPage ? 'waiting' : 'none',
        outbox: [],
        seen: { questions: 0, helpers: 0, closed: false },
        endedAt: null,
      },
      ears,
    );
  };

  /** `byItself`: nobody pressed Send, the time ran out (D13). */
  const send = (alone: AloneAnswer, byItself = false) => {
    const real = !practice && (CONNECTED || !isExample);
    const id = real ? newToken() : null;
    const report = { ...draft(alone, id ?? undefined), user_confirmed: !byItself };
    dispatch({ type: byItself ? 'NO_RESPONSE_TIMEOUT' : 'SEND', report });
    ringer.end();
    setHelpers([]);
    setByHand([]);
    setIncidentId(id);
    setAllTold(!id);
    if (id) post(id, report);
    else deliver(practice ? 'allDelivered' : fake.preset);
    // Nobody has checked a message that went by itself, so nothing is learned from it (D29).
    if (byItself) forgetSaid();
    if (practice) setPracticeResult({ seconds: secondsSince(startedAt) });
  };

  // The second try of a scripted delivery gets through, so the fake failure is not a dead end.
  const tryAgain = () => (incidentId ? office.tryNow(incidentId) : deliver('allDelivered'));

  /** Everyone who can still be written to from the phone's own messages. */
  const unsent = () =>
    (incidentId ? (office.packet(incidentId)?.readers ?? []) : [])
      .filter((l) => (l.state === 'waiting' || l.state === 'cannot') && canSendByHand(l.to, l.name, settings.region));
  const sentByHand = ({ to, name }: Reached) => {
    if (incidentId) office.sentByHand(incidentId, to);
    setByHand((list) => [...list, { to, name }]);
  };

  /** The emergency number gets English (D22), a contact their own language. */
  const languageOf = (name: string | null): Locale => contacts.find((c) => name !== null && firstOf(c) === name)?.language ?? 'en';
  const later = (kind: FollowUp, report: Report) => (name: string | null) => followUpText(languageOf(name), kind, report);

  /** An answer from the person. Says how it went out, so the screen never claims more than that. */
  const reply = (answer: StringKey | OwnPhrase): ReplyWent => {
    const say = (locale: Locale) => (typeof answer === 'string' ? translate(locale, answer) : answer.text);
    const text = typeof answer === 'string' ? t(answer) : answer.text;
    dispatch({ type: 'REPLY', message: { from: 'user', text, at: new Date().toISOString() } });
    if (!incidentId) return 'page'; // Practice, and the scripted deliveries.
    return office.reply(incidentId, text, (name) => `${person.name.trim() || 'Awaz'}: ${say(languageOf(name))}`);
  };
  const notResponding = () => {
    const text = t('active.notResponding');
    dispatch({ type: 'REPLY', message: { from: 'app', text, at: new Date().toISOString() } });
    if (incidentId && machine.report) office.silent(incidentId, text, later('silent', machine.report));
  };

  /** Leaves the end screen. Practice leaves no trace in the history. */
  const finish = () => {
    if (practice && machine.state === 'cancelled') setPracticeResult({ seconds: null });
    setRun(undefined);
    setPractice(false);
    setIncidentId(null);
    dispatch({ type: 'RESET' });
  };

  // The opt-in timer runs on every screen: someone who goes back to home may still fall silent.
  const unsentYet = machine.state === 'listening' || machine.state === 'grid' || machine.state === 'confirming';
  /** Answered on the screen but not yet part of the message. */
  const pending = useRef<{ alone: AloneAnswer; pictures: PhraseId[] }>({ alone: 'unknown', pictures: [] });
  const note = (more: Partial<typeof pending.current>) => {
    pending.current = { ...pending.current, ...more };
    stillHere();
  };
  const noAnswer = () => {
    if (!unsentYet) return notResponding();
    const { pictures, alone } = pending.current;
    pending.current = { alone, pictures: [] };
    // Ticked pictures become the message first, and the time starts once more over it.
    if (machine.state === 'grid' && pictures.length) return dispatch({ type: 'ICON_CHOSEN', phraseIds: pictures });
    send(alone, true);
  };
  const { until, stillHere } = useSilence(
    settings.timer && (unsentYet || inIncident(machine.state)),
    settings.timerSeconds,
    // Every word heard or picked is a sign of life. A question from the other side is not.
    unsentYet ? machine : 'active',
    inCall,
    noAnswer,
  );

  // Behind a call or a dark screen Android would stop every timer, and with them each new try (D59).
  const working = !isExample && !practice && (live || !allTold || (unsentYet && settings.timer));
  useEffect(() => stayAwake(working), [working]);

  // Before the next one, which may already make a page.
  useEffect(() => {
    operator.code = code;
  }, [code]);

  // Goes on where the phone closed the app.
  useEffect(() => {
    finishErasing();
    office.resume(load('packets') ?? [], live ? incidentId : null, ears, Date.now());
    // The calls this phone was making ended with the app. They can be started again with one press.
    const call = machine.channels.find((c) => c.channel === 'caregiverCall');
    if (live && incidentId && office.packet(incidentId)?.rungHere && (call?.status === 'queued' || call?.status === 'sending')) {
      dispatch({ type: 'CHANNEL_UPDATE', attempt: { ...call, status: 'failed', rang: true } });
    }
    // Once, at the start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tells the end to everyone who was told the beginning.
  const over = machine.state === 'closed' ? 'close' : machine.state === 'falseAlarm' ? 'falseAlarm' : null;
  useEffect(() => {
    if (over) ringer.end();
    if (!over || !machine.report || practice) return;
    const { channels, messages, state, report } = machine;
    // Now and not at Done, or closing the app on the last screen would lose it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistory((list) => [{ id: report.incident_id, at: report.created_at, status: state as 'closed' | 'falseAlarm', report, channels, messages }, ...list.filter((h) => h.id !== report.incident_id)].slice(0, MAX_HISTORY));
    if (!incidentId) return;
    office.end(incidentId, over, later(over === 'close' ? 'ok' : 'falseAlarm', report), Date.now());
    // The hard work of learning waits until the emergency is over.
    learnFrom(machine.chosen);
    // Only the end itself counts, not what changes on screen after it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incidentId, over]);

  // A clearly better or new position is passed on when the phone has finished looking.
  const { report } = machine;
  useEffect(() => {
    if (!incidentId || !live || !report || !fix || found.improving) return;
    const { lat, lon, accuracy_m } = report.location;
    const before = lat === null || lon === null ? null : { lat, lon, accuracy_m, source: 'gps' as const };
    if (!worthTelling(before, fix)) return;
    const place = { lat: fix.lat, lon: fix.lon, accuracy_m: fix.accuracy_m };
    const moved: Report = { ...report, location: { ...report.location, ...place, source: fix.source } };
    dispatch({ type: 'MOVED', location: moved.location });
    office.moved(incidentId, place, (name) => smsText(languageOf(name), moved), later('moved', moved));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incidentId, live, report, fix, found.improving]);

  // The example person is never saved, so a developer's phone holds no made-up patient.
  useEffect(() => {
    if (!isExample) save('state', { onboarded, person, contacts, medical, consent, settings, own, code, history } satisfies Saved);
  }, [isExample, onboarded, person, contacts, medical, consent, settings, own, code, history]);
  useEffect(() => {
    if (!isExample) save('incident', live ? ({ machine, id: incidentId, helpers, byHand } satisfies Running) : null);
  }, [isExample, live, machine, incidentId, helpers, byHand]);

  // Whoever got the message from the person's own hand has to hear the end the same way.
  const farewell = byHand.map((r) => ({
    ...r,
    text: report ? later(over === 'falseAlarm' ? 'falseAlarm' : 'ok', report)(r.name) : '',
    done: () => setByHand((list) => list.filter((x) => x !== r)),
  }));
  const allowed: Record<keyof typeof permissions.allowed, Allowance> = isExample ? { mic: 'yes', location: 'yes', sms: 'yes', phone: 'yes' } : permissions.allowed;

  const removeOwn = (id: OwnId) => {
    dropPhrase(id);
    setOwn((list) => list.filter((p) => p.id !== id));
  };

  const deleteEverything = () => {
    if (live) return;
    if (practice) endPractice();
    dispatch({ type: 'CANCEL' });
    dispatch({ type: 'RESET' });
    setPerson(nobody);
    setContacts([]);
    setMedical(noMedical);
    setConsent(noConsent);
    ringer.end();
    office.halt();
    const pages = pagesToErase();
    eraseEverything();
    erasePages(pages);
    setExample(false);
    setOwn([]);
    setCode('');
    setHistory([]);
    setSettings(defaultSettings);
    setPracticeResult(undefined);
    dispatch({ type: 'OPT_IN', on: false });
    setOnboarded(false);
  };

  return {
    machine, dispatch, onboarded, setOnboarded, person, setPerson, contacts, setContacts, medical, setMedical,
    consent, setConsent, allowed, askFor: permissions.ask, enrolment, scripted, settings, setSettings, own, setOwn, removeOwn, code, setCode, codeWorks, checkCode, hasPage, history, setHistory,
    practice, setPractice, practiceResult, draft, fake, setFake, fix, improving: found.improving, helpers, allTold, reply, unsent, sentByHand,
    quiet, ringing, ringer, callEmergency, isExample,
    farewell, live, until, unsentYet, note, stillHere, start, send, tryAgain, finish, deleteEverything,
  };
}

const AppContext = createContext<ReturnType<typeof useAppValue> | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  return <AppContext value={useAppValue()}>{children}</AppContext>;
}

export function useApp() {
  const value = use(AppContext);
  if (!value) throw new Error('useApp needs AppStateProvider');
  return value;
}

/** Whether speaking can work at all. If not, SOS opens the pictures. */
export function useVoiceReady() {
  const { enrolment, scripted } = useApp();
  return scripted || canRecognise(enrolment, 'emergency');
}

/** First name, for "Call to Mitali". */
export const firstName = (contacts: Contact[]) => (contacts[0] ? firstOf(contacts[0]) : '');

/** The question still to be answered. What Awaz adds by itself is not an answer. */
export function waitingQuestion(messages: Message[]) {
  const last = messages.filter((m) => m.from !== 'app').at(-1);
  return last && last.from !== 'user' ? last.text : null;
}

/** In practice the questions come from a script, one after the last answer. */
export function usePracticeQuestions(t: (key: StringKey) => string) {
  const { machine, practice, dispatch } = useApp();
  const asked = machine.messages.filter((m) => m.from === 'dispatcher').length;
  const waiting = waitingQuestion(machine.messages) !== null;
  const next = practiceQuestions[asked];
  const ask = useCallback(
    () => next && dispatch({ type: 'QUESTION_RECEIVED', message: { from: 'dispatcher', text: t(next), at: new Date().toISOString() } }),
    [next, dispatch, t],
  );
  const due = practice && machine.state === 'active' && !waiting && !!next;
  useEffect(() => {
    if (!due) return;
    const id = setTimeout(ask, 2500);
    return () => clearTimeout(id);
    // `ask` changes with every render of the locale provider; only a new question should restart the wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due, asked]);
}

/** What the emergency number is called on screen. Only a release may say 112. */
export function useNumberName() {
  const { t } = useLocale();
  return REAL_112 ? '112' : t('home.simulatedNumber');
}
