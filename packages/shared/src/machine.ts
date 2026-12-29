import type { Said } from './report';
import type { StringKey } from './strings/t';
import type { Candidate, ChannelAttempt, Message, PhraseId, Report } from './types';

// PRD sections 11.6 and 12.2.
export const PRESELECT_AT = 0.75;
// The PRD says 0.40, for a model that shares 1 between the phrases. Ours also counts "none of these", and on 33 people
// the right phrase was among the three shown in 94 of 100 answers between this and 0.75 (docs/speech.md).
export const UNSURE_AT = 0.15;
export const MAX_UTTERANCES = 3;
/** After this many tries with nothing understood the pictures open by themselves. */
export const TRIES_BEFORE_PICTURES = 2;

export type IncidentState =
  | 'idle' | 'listening' | 'grid' | 'confirming' | 'sending'
  | 'retrying' | 'active' | 'closed' | 'falseAlarm' | 'cancelled';

export type Machine = {
  state: IncidentState;
  utterances: Candidate[][];
  /** The phrases that make the message, and how each got there. */
  chosen: Said[];
  awaitingPick: boolean;
  /** What the last utterance came to: heard clearly, or picked from the three. */
  heard: PhraseId | null;
  report: Report | null;
  channels: ChannelAttempt[];
  messages: Message[];
  noResponseOptIn: boolean;
};

export type IncidentEvent =
  | { type: 'SOS_PRESSED' }
  | { type: 'HEARD'; candidates: Candidate[]; preselect?: number } // best first; `preselect` from the user's setting
  | { type: 'PICK'; phraseId: PhraseId | null } // "Which one did you say?"; null is "None of these"
  | { type: 'DONE' } // "Done" while listening, "Continue" while sending
  | { type: 'SHOW_GRID' }
  | { type: 'ICON_CHOSEN'; phraseIds: PhraseId[]; removed?: PhraseId[] } // `removed`: heard phrases the user un-ticked
  | { type: 'CHANGE' }
  | { type: 'CANCEL' }
  | { type: 'SEND'; report: Report }
  | { type: 'NO_RESPONSE_TIMEOUT'; report: Report }
  | { type: 'CHANNEL_UPDATE'; attempt: ChannelAttempt }
  | { type: 'QUESTION_RECEIVED'; message: Message }
  | { type: 'REPLY'; message: Message }
  | { type: 'MOVED'; location: Report['location'] }
  | { type: 'CLOSE' }
  | { type: 'FALSE_ALARM' }
  | { type: 'RESET' };

export const initialMachine = (noResponseOptIn = false): Machine => ({
  state: 'idle',
  utterances: [],
  chosen: [],
  awaitingPick: false,
  heard: null,
  report: null,
  channels: [],
  messages: [],
  noResponseOptIn,
});

const choose = (chosen: Said[], said: Said): Said[] =>
  chosen.some((c) => c.phraseId === said.phraseId) ? chosen : [...chosen, said];

const afterTry = (tries: number, chosen: Said[]): IncidentState =>
  tries === MAX_UTTERANCES ? 'confirming' : tries === TRIES_BEFORE_PICTURES && !chosen.length ? 'grid' : 'listening';

/**
 * The live page is only a page, and starting a call only dials: until a message gets through, or a caregiver answers,
 * nobody has been reached.
 */
const reaches = (c: ChannelAttempt) => c.channel !== 'incidentPage' && c.channel !== 'call112';
/** What a test build only pretended counts as long as nothing real is still to be sent. */
export const reachedSomeone = (channels: ChannelAttempt[]) => {
  const got = channels.filter((c) => reaches(c) && c.status === 'delivered');
  return got.some((c) => !c.pretend) || (got.length > 0 && channels.every((c) => !isMessage(c) || !!c.pretend));
};
const isMessage = (c: ChannelAttempt) => c.channel === 'sms112' || c.channel === 'caregiverSms';

/** This build sent nothing to anyone, it only showed how that looks. */
export const onlyPretended = (channels: ChannelAttempt[]) =>
  reachedSomeone(channels) && channels.every((c) => !reaches(c) || c.status !== 'delivered' || !!c.pretend);

/** How far the news has come. A message that left is not yet one that arrived, and neither is an answer. */
export function progress(channels: ChannelAttempt[], answered = false): 'none' | 'left' | 'arrived' | 'answered' {
  const real = channels.filter((c) => c.status === 'delivered' && !c.pretend);
  if (answered || real.some((c) => c.channel === 'caregiverCall')) return 'answered';
  if (real.some((c) => c.arrived)) return 'arrived';
  return reachedSomeone(channels) ? 'left' : 'none';
}

/** The words for one row. "Delivered" would claim more than a phone knows, so it is never said. */
export function statusKey({ channel, status, pretend, unsure, arrived, rang, why, server, refused }: ChannelAttempt): StringKey {
  if (pretend) return 'status.pretend';
  if (unsure) return 'status.unsure';
  if (refused && status === 'failed') return 'status.noCode';
  if (server && status === 'delivered') return 'status.byServer';
  if (channel === 'call112' && status === 'sending') return 'status.dialled';
  if (channel === 'caregiverCall') {
    if (status === 'failed' && why) return ({ notAllowed: 'status.callNotAllowed', noSim: 'ready.simBad', airplane: 'ready.airplane', noStart: 'status.callNoStart' } as const)[why];
    return ({ queued: 'status.callNext', sending: 'status.calling', delivered: 'status.answered', retrying: 'status.retrying', failed: rang ? 'status.rang' : 'status.callFailed' } as const)[status];
  }
  if (status === 'delivered') return channel === 'incidentPage' ? 'status.pageReady' : arrived ? 'status.arrived' : 'status.left';
  return `status.${status}`;
}

export const inIncident = (state: IncidentState) => state === 'sending' || state === 'retrying' || state === 'active';

// An event that is not legal in the current state returns the same object.
export function incidentReducer(m: Machine, event: IncidentEvent): Machine {
  const { state } = m;
  const reached = state === 'active' || (state === 'sending' && reachedSomeone(m.channels));

  switch (event.type) {
    case 'SOS_PRESSED':
      return state === 'idle' ? { ...initialMachine(m.noResponseOptIn), state: 'listening' } : m;

    case 'HEARD': {
      const top = event.candidates[0];
      if (state !== 'listening' || !top || m.utterances.length >= MAX_UTTERANCES) return m;
      const utterances = [...m.utterances, event.candidates];
      const clear = top.confidence >= (event.preselect ?? PRESELECT_AT);
      const awaitingPick = !clear && top.confidence >= UNSURE_AT;
      const chosen = clear ? choose(m.chosen, { ...top, by: 'voice', utterance: utterances.length }) : m.chosen;
      const next = awaitingPick ? state : afterTry(utterances.length, chosen);
      return { ...m, state: next, utterances, chosen, awaitingPick, heard: clear ? top.phraseId : null };
    }

    case 'PICK': {
      if (state !== 'listening' || !m.awaitingPick) return m;
      const chosen = event.phraseId ? choose(m.chosen, { phraseId: event.phraseId, by: 'user', utterance: m.utterances.length }) : m.chosen;
      const next = afterTry(m.utterances.length, chosen);
      return { ...m, state: next, chosen, awaitingPick: false, heard: event.phraseId };
    }

    case 'DONE':
      if (state === 'listening' && m.chosen.length) return { ...m, state: 'confirming', awaitingPick: false };
      return state === 'sending' && reachedSomeone(m.channels) ? { ...m, state: 'active' } : m;

    case 'SHOW_GRID':
      return state === 'listening' ? { ...m, state: 'grid', awaitingPick: false } : m;

    case 'ICON_CHOSEN': {
      if (state !== 'grid') return m;
      const kept = m.chosen.filter((c) => !event.removed?.includes(c.phraseId));
      const chosen = event.phraseIds.reduce((all, id) => choose(all, { phraseId: id, by: 'user' }), kept);
      return chosen.length ? { ...m, state: 'confirming', chosen } : m;
    }

    case 'CHANGE':
      if (state === 'grid') return { ...m, state: 'listening' };
      // Start speaking over, or a user at three utterances could not say anything new.
      return state === 'confirming' ? { ...m, state: 'listening', utterances: [], chosen: [], heard: null } : m;

    case 'CANCEL':
      return state === 'listening' || state === 'grid' || state === 'confirming' ? { ...m, state: 'cancelled' } : m;

    case 'SEND':
      return state === 'confirming'
        ? { ...m, state: 'sending', report: { ...event.report, user_confirmed: true } }
        : m;

    case 'NO_RESPONSE_TIMEOUT':
      // D13
      return m.noResponseOptIn && (state === 'listening' || state === 'grid' || state === 'confirming')
        ? { ...m, state: 'sending', awaitingPick: false, report: { ...event.report, user_confirmed: false } }
        : m;

    case 'CHANNEL_UPDATE': {
      if (!inIncident(state)) return m;
      const channels = [...m.channels.filter((c) => c.channel !== event.attempt.channel), event.attempt];
      const next = { ...m, channels };
      if (state === 'active') return next;
      const calls = channels.filter((c) => reaches(c) && !c.pretend);
      const allFailed = calls.length > 0 && calls.every((c) => c.status === 'failed' || c.status === 'retrying');
      return { ...next, state: allFailed ? 'retrying' : 'sending' };
    }

    case 'QUESTION_RECEIVED':
      // A question proves that someone has read the message, whatever the channels say.
      return inIncident(state) ? { ...m, state: 'active', messages: [...m.messages, event.message] } : m;

    case 'REPLY':
      // Awaz itself may have something to say before anyone has been reached.
      return state === 'active' || (inIncident(state) && event.message.from === 'app') ? { ...m, messages: [...m.messages, event.message] } : m;

    case 'MOVED':
      return inIncident(state) && m.report ? { ...m, report: { ...m.report, location: event.location } } : m;

    case 'CLOSE':
      return reached ? { ...m, state: 'closed' } : m;

    case 'FALSE_ALARM':
      return inIncident(state) ? { ...m, state: 'falseAlarm' } : m;

    case 'RESET':
      return state === 'closed' || state === 'falseAlarm' || state === 'cancelled'
        ? initialMachine(m.noResponseOptIn)
        : m;
  }
}
