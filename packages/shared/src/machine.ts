import type { Candidate, ChannelAttempt, Message, PhraseId, Report } from './types';

// PRD sections 11.6 and 12.2.
export const PRESELECT_AT = 0.75;
export const UNSURE_AT = 0.4;
export const MAX_UTTERANCES = 3;

export type IncidentState =
  | 'idle' | 'listening' | 'grid' | 'confirming' | 'sending'
  | 'retrying' | 'active' | 'closed' | 'falseAlarm' | 'cancelled';

export type Chosen = { phraseId: PhraseId; by: 'voice' | 'user' };

export type Machine = {
  state: IncidentState;
  utterances: Candidate[][];
  chosen: Chosen[];
  awaitingPick: boolean;
  report: Report | null;
  channels: ChannelAttempt[];
  messages: Message[];
  noResponseOptIn: boolean;
};

export type IncidentEvent =
  | { type: 'SOS_PRESSED' }
  | { type: 'HEARD'; candidates: Candidate[] } // best first
  | { type: 'PICK'; phraseId: PhraseId | null } // "Which one did you say?"; null is "None of these"
  | { type: 'DONE' } // "Done" while listening, "Continue" while sending
  | { type: 'SHOW_GRID' }
  | { type: 'ICON_CHOSEN'; phraseIds: PhraseId[] }
  | { type: 'CHANGE' }
  | { type: 'CANCEL' }
  | { type: 'SEND'; report: Report }
  | { type: 'NO_RESPONSE_TIMEOUT'; report: Report }
  | { type: 'CHANNEL_UPDATE'; attempt: ChannelAttempt }
  | { type: 'QUESTION_RECEIVED'; message: Message }
  | { type: 'REPLY'; message: Message }
  | { type: 'CLOSE' }
  | { type: 'FALSE_ALARM' }
  | { type: 'RESET' };

export const initialMachine = (noResponseOptIn = false): Machine => ({
  state: 'idle',
  utterances: [],
  chosen: [],
  awaitingPick: false,
  report: null,
  channels: [],
  messages: [],
  noResponseOptIn,
});

const choose = (chosen: Chosen[], phraseId: PhraseId, by: Chosen['by']): Chosen[] =>
  chosen.some((c) => c.phraseId === phraseId) ? chosen : [...chosen, { phraseId, by }];

const delivered = (m: Machine) => m.channels.some((c) => c.status === 'delivered');

// An event that is not legal in the current state returns the same object.
export function incidentReducer(m: Machine, event: IncidentEvent): Machine {
  const { state } = m;
  const inIncident = state === 'sending' || state === 'retrying' || state === 'active';
  const reached = state === 'active' || (state === 'sending' && delivered(m));

  switch (event.type) {
    case 'SOS_PRESSED':
      return state === 'idle' ? { ...initialMachine(m.noResponseOptIn), state: 'listening' } : m;

    case 'HEARD': {
      const top = event.candidates[0];
      if (state !== 'listening' || !top || m.utterances.length >= MAX_UTTERANCES) return m;
      const utterances = [...m.utterances, event.candidates];
      const awaitingPick = top.confidence >= UNSURE_AT && top.confidence < PRESELECT_AT;
      const chosen = top.confidence >= PRESELECT_AT ? choose(m.chosen, top.phraseId, 'voice') : m.chosen;
      const next = utterances.length === MAX_UTTERANCES && !awaitingPick ? 'confirming' : state;
      return { ...m, state: next, utterances, chosen, awaitingPick };
    }

    case 'PICK': {
      if (state !== 'listening' || !m.awaitingPick) return m;
      const chosen = event.phraseId ? choose(m.chosen, event.phraseId, 'user') : m.chosen;
      const next = m.utterances.length === MAX_UTTERANCES ? 'confirming' : state;
      return { ...m, state: next, chosen, awaitingPick: false };
    }

    case 'DONE':
      if (state === 'listening' && m.chosen.length) return { ...m, state: 'confirming', awaitingPick: false };
      return state === 'sending' && delivered(m) ? { ...m, state: 'active' } : m;

    case 'SHOW_GRID':
      return state === 'listening' ? { ...m, state: 'grid', awaitingPick: false } : m;

    case 'ICON_CHOSEN': {
      if (state !== 'grid' || !event.phraseIds.length) return m;
      const chosen = event.phraseIds.reduce((all, id) => choose(all, id, 'user'), m.chosen);
      return { ...m, state: 'confirming', chosen };
    }

    case 'CHANGE':
      if (state === 'grid') return { ...m, state: 'listening' };
      // Start speaking over, or a user at three utterances could not say anything new.
      return state === 'confirming' ? { ...m, state: 'listening', utterances: [], chosen: [] } : m;

    case 'CANCEL':
      return state === 'listening' || state === 'grid' || state === 'confirming' ? { ...m, state: 'cancelled' } : m;

    case 'SEND':
      return state === 'confirming'
        ? { ...m, state: 'sending', report: { ...event.report, user_confirmed: true } }
        : m;

    case 'NO_RESPONSE_TIMEOUT':
      return state === 'listening' && m.noResponseOptIn
        ? { ...m, state: 'sending', report: { ...event.report, user_confirmed: false } }
        : m;

    case 'CHANNEL_UPDATE': {
      if (!inIncident) return m;
      const channels = [...m.channels.filter((c) => c.channel !== event.attempt.channel), event.attempt];
      const next = { ...m, channels };
      if (state === 'active') return next;
      const allFailed = channels.every((c) => c.status === 'failed' || c.status === 'retrying');
      return { ...next, state: allFailed ? 'retrying' : 'sending' };
    }

    case 'QUESTION_RECEIVED':
      return reached ? { ...m, state: 'active', messages: [...m.messages, event.message] } : m;

    case 'REPLY':
      return state === 'active' ? { ...m, messages: [...m.messages, event.message] } : m;

    case 'CLOSE':
      return reached ? { ...m, state: 'closed' } : m;

    case 'FALSE_ALARM':
      return inIncident ? { ...m, state: 'falseAlarm' } : m;

    case 'RESET':
      return state === 'closed' || state === 'falseAlarm' || state === 'cancelled'
        ? initialMachine(m.noResponseOptIn)
        : m;
  }
}
