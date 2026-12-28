// What each phrase says about the emergency (PRD Appendix A, with the corrections in 00-overview.md).
import type { PhraseId } from '../types';
import type { Report } from './report.gen';

type E = Report['emergency'];
export type Slots = Partial<Pick<E, 'category' | 'who' | 'breathing' | 'bleeding' | 'alone' | 'danger_present'>> & {
  subtype?: string;
  atHome?: 'yes' | 'no';
};

/** `who` is only set by words that say it: "I fell" is about the person, "chest pain" does not say whose. */
export const phraseSlots: Record<PhraseId, Slots> = {
  help: {},
  ambulance: { category: 'medical', subtype: 'ambulance' },
  police: { category: 'crime', subtype: 'police' },
  fire: { category: 'fire', danger_present: 'yes' },
  chest_pain: { category: 'medical', subtype: 'chest_pain' },
  cant_breathe: { category: 'medical', breathing: 'difficulty', who: 'self' },
  fell: { category: 'medical', subtype: 'fall', who: 'self' },
  stroke: { category: 'medical', subtype: 'suspected_stroke' },
  bleeding: { category: 'medical', bleeding: 'yes' },
  seizure: { category: 'medical', subtype: 'seizure' },
  dizzy: { category: 'medical', subtype: 'dizziness' },
  pain: { category: 'medical', subtype: 'pain' },
  accident: { category: 'accident', subtype: 'accident' },
  someone_hurt: { category: 'medical', subtype: 'injury', who: 'other' },
  alone: { alone: 'yes', who: 'self' },
  not_alone: { alone: 'no' },
  at_home: { atHome: 'yes' },
  outside: { atHome: 'no' },
  danger: { danger_present: 'yes', who: 'self' },
  thief: { category: 'crime', subtype: 'break_in' },
  // Replies: they answer questions during an incident and say nothing about the emergency.
  yes: {}, no: {}, repeat: {}, fast: {}, ok: {},
};

/** When two are said, the one that can hurt the most people names the incident. Both stay in the message. */
export const CATEGORY_ORDER: E['category'][] = ['fire', 'medical', 'crime', 'accident', 'other', 'unknown'];

/** "I am alone" and "someone is hurt", or "someone is with me", cannot both be taken as said. */
export const aloneConflict = (ids: PhraseId[]) =>
  ids.includes('alone') && (ids.includes('someone_hurt') || ids.includes('not_alone'));
