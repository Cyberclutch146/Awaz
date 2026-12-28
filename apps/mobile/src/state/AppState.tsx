// Everything the app knows. Kept on the phone, and loaded before the first screen is drawn.
import {
  deliveryPresets, eventsTo, fillReport, followUpText, fullNumber, incidentReducer, incidents, inIncident, initialMachine, phrases, t as translate, practiceQuestions, profile, relayScript, smsText,
  type AloneAnswer, type ChannelAttempt, type DeliveryPresetId, type Fix, type IncidentEvent, type IncidentState, type Locale,
  type Machine, type MedicalCard, type Message, type Ears, type FollowUp, type Helper, type PhraseId, type ReplyWent, type Report, type ScenarioId, type StringKey,
} from '@awaz/shared';
import { createContext, use, useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { API_URL, CONNECTED, SIMULATED_112, WEB_URL } from '../lib/config';
import { load, save } from '../lib/db';
import { newToken } from '../lib/ids';
import { useLocation, worthTelling } from '../lib/location';
import { office } from '../lib/office';
import { usePermissions, type Allowance } from '../lib/permissions';
import { callSimulated112, canSendByHand } from '../lib/sms';
import { canRecognise, eraseEverything, forgetSaid, learnFrom, loadVoice, TAKES, useEnrolment, type Enrolment } from '../speech/voice';
import { useLocale } from '../theme/LocaleProvider';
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

export const defaultSettings = {
  callToo: false,
  timer: false,
  timerSeconds: 60,
  rate: 'normal' as 'slow' | 'normal' | 'fast',
  ask: 'normal' as 'more' | 'normal' | 'less',
};

/** What is kept between runs. Recordings are kept apart, in `speech/voice.ts`. */
type Saved = {
  onboarded: boolean;
  person: Person;
  contacts: Contact[];
  medical: Medical;
  consent: typeof noConsent;
  settings: typeof defaultSettings;
  history: PastIncident[];
};
const blank: Saved = {
  onboarded: false, person: nobody, contacts: [], medical: noMedical, consent: noConsent, settings: defaultSettings, history: [],
};
// Development starts past onboarding, as the fictional Arun Mukherjee, until "Delete everything". Nothing else ever does.
const example: Saved = {
  ...blank, ...arun, onboarded: true, history: pastFixtures,
  consent: { voice: true, health: true, location: true, sending: true },
};
const MAX_HISTORY = 50;
const firstOf = (c: Contact) => c.name.trim().split(/\s+/)[0];
const secondsSince = (at: number) => Math.round((Date.now() - at) / 1000);

/** The incident on screen, as it is kept in case the phone closes the app. */
type Running = { machine: Machine; id: string | null; helpers: Helper[]; byHand: Reached[] };
/** Someone the person wrote to themselves, from the phone's own messages. */
export type Reached = { to: string; name: string | null };

const begin = () => {
  loadVoice();
  const saved = load<Partial<Saved>>('state');
  const isExample = __DEV__ && !saved;
  return { isExample, state: { ...(isExample ? example : blank), ...saved }, running: load<Running>('incident') };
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
      url: API_URL && WEB_URL && id !== 'draft' ? `${WEB_URL}/i/${id}` : '',
    });

  const words = useRef(t);
  const callToo = useRef(settings.callToo);
  useEffect(() => {
    words.current = t;
    callToo.current = settings.callToo;
  });
  const [ears] = useState((): Ears => {
    let called = false;
    return {
      onChannel: (attempt) => {
        dispatch({ type: 'CHANNEL_UPDATE', attempt });
        if (attempt.channel === 'sms112' && attempt.status === 'queued') called = false;
        // The call fills the screen, so the message goes first. If that is stuck, the call does not wait for it.
        if (called || !callToo.current || attempt.channel !== 'sms112' || attempt.status === 'queued' || attempt.status === 'sending') return;
        called = true;
        callSimulated112().then(
          // Only dialled: the phone does not say whether anyone answered.
          (how) => dispatch({ type: 'CHANNEL_UPDATE', attempt: { channel: 'call112', status: 'sending', ...(how === 'pretend' && { pretend: true }) } }),
          () => dispatch({ type: 'CHANNEL_UPDATE', attempt: { channel: 'call112', status: 'failed' } }),
        );
      },
      onQuestion: (message) => dispatch({ type: 'QUESTION_RECEIVED', message }),
      onHelper: (helper) => setHelpers((list) => (list.some((h) => h.name === helper.name) ? list : [...list, helper])),
      onPageClosed: () =>
        dispatch({ type: 'REPLY', message: { from: 'app', text: words.current('active.pageClosed'), at: new Date().toISOString() } }),
      onAllTold: () => setAllTold(true),
    };
  });

  const post = (id: string, report: Report) =>
    office.send(
      {
        id,
        key: newToken() + newToken(),
        report,
        calls: contacts.map((c) => ({
          token: newToken(), name: firstOf(c).slice(0, 120), phone: fullNumber(c.phone) ?? '', language: c.language,
          script: relayScript(c.language, report).slice(0, 2000),
        })),
        readers: [
          { to: SIMULATED_112, name: null, first: smsText('en', report), state: 'waiting', then: [] },
          ...contacts.map((c) => ({ to: c.phone, name: firstOf(c), first: smsText(c.language, report), state: 'waiting' as const, then: [] })),
        ],
        page: API_URL ? 'waiting' : 'none',
        outbox: [],
        seen: { questions: 0, helpers: 0, closed: false },
        endedAt: null,
      },
      ears,
    );

  /** `byItself`: nobody pressed Send, the time ran out (D13). */
  const send = (alone: AloneAnswer, byItself = false) => {
    const real = !practice && (CONNECTED || !isExample);
    const id = real ? newToken() : null;
    const report = { ...draft(alone, id ?? undefined), user_confirmed: !byItself };
    dispatch({ type: byItself ? 'NO_RESPONSE_TIMEOUT' : 'SEND', report });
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
      .filter((l) => (l.state === 'waiting' || l.state === 'cannot') && canSendByHand(l.to));
  const sentByHand = ({ to, name }: Reached) => {
    if (incidentId) office.sentByHand(incidentId, to);
    setByHand((list) => [...list, { to, name }]);
  };

  /** The emergency number gets English (D22), a contact their own language. */
  const languageOf = (name: string | null): Locale => contacts.find((c) => name !== null && firstOf(c) === name)?.language ?? 'en';
  const later = (kind: FollowUp, report: Report) => (name: string | null) => followUpText(languageOf(name), kind, report);

  /** An answer from the person. Says how it went out, so the screen never claims more than that. */
  const reply = (key: StringKey): ReplyWent => {
    dispatch({ type: 'REPLY', message: { from: 'user', text: t(key), at: new Date().toISOString() } });
    if (!incidentId) return 'page'; // Practice, and the scripted deliveries.
    return office.reply(incidentId, t(key), (name) => `${person.name.trim() || 'Awaz'}: ${translate(languageOf(name), key)}`);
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
    noAnswer,
  );

  // Goes on where the phone closed the app.
  useEffect(() => {
    office.resume(load('packets') ?? [], live ? incidentId : null, ears, Date.now());
    // Once, at the start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tells the end to everyone who was told the beginning.
  const over = machine.state === 'closed' ? 'close' : machine.state === 'falseAlarm' ? 'falseAlarm' : null;
  useEffect(() => {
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
    if (!isExample) save('state', { onboarded, person, contacts, medical, consent, settings, history } satisfies Saved);
  }, [isExample, onboarded, person, contacts, medical, consent, settings, history]);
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

  const deleteEverything = () => {
    if (live) return;
    if (practice) endPractice();
    dispatch({ type: 'CANCEL' });
    dispatch({ type: 'RESET' });
    setPerson(nobody);
    setContacts([]);
    setMedical(noMedical);
    setConsent(noConsent);
    office.halt();
    eraseEverything();
    setExample(false);
    setHistory([]);
    setSettings(defaultSettings);
    setPracticeResult(undefined);
    dispatch({ type: 'OPT_IN', on: false });
    setOnboarded(false);
  };

  return {
    machine, dispatch, onboarded, setOnboarded, person, setPerson, contacts, setContacts, medical, setMedical,
    consent, setConsent, allowed, askFor: permissions.ask, enrolment, scripted, settings, setSettings, history, setHistory,
    practice, setPractice, practiceResult, draft, fake, setFake, fix, improving: found.improving, helpers, allTold, reply, unsent, sentByHand,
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
