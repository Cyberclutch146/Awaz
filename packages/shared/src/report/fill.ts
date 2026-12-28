// Phrases, profile and place in; one report out. Nothing is guessed: what was not said is "unknown".
import type { PhraseId } from '../types';
import type { Report } from './report.gen';
import { aloneConflict, CATEGORY_ORDER, phraseSlots } from './slots';

/** One chosen phrase. Without a confidence it was picked by hand. */
export type Said = { phraseId: PhraseId; by: 'voice' | 'user'; confidence?: number; utterance?: number };
export type AloneAnswer = 'yes' | 'no' | 'unknown';
export type Me = {
  name: string;
  age: string;
  sex: 'male' | 'female' | 'other' | 'noSay' | null;
  address: string;
  languages: string[];
};
export type MedicalCard = { conditions: string; medicines: string; allergies: string; blood: string; notes: string };
export type Fix = { lat: number; lon: number; accuracy_m: number | null; source: 'gps' | 'last_known' };

export type FillInput = {
  id: string;
  at: string;
  said: Said[];
  /** The answer to "Are you alone?", asked only when the phrases disagree. */
  alone?: AloneAnswer;
  me: Me;
  /** Null when the person did not agree to share it. */
  medical: MedicalCard | null;
  fix: Fix | null;
  /** First names. */
  contacts: string[];
  url: string;
};

/** The one value they agree on, or "unknown" when they do not. */
const agreed = <T extends string>(values: (T | undefined)[]): T | 'unknown' => {
  const said = new Set(values.filter((v) => v !== undefined));
  return said.size === 1 ? [...said][0]! : 'unknown';
};

const clean = (text: string, max: number) => text.replace(/\s+/g, ' ').trim().slice(0, max);
/** "Stroke, high BP" typed in one field. */
const list = (text: string) =>
  text.split(/[,;\n]/).map((x) => clean(x, 200)).filter(Boolean).slice(0, 20);

const age = (text: string) => {
  const n = Number(text.trim());
  return text.trim() && Number.isInteger(n) && n >= 0 && n <= 130 ? n : null;
};

export function fillReport({ id, at, said, alone = 'unknown', me, medical, fix, contacts, url }: FillInput): Report {
  const ids = said.map((s) => s.phraseId);
  const slots = ids.map((p) => phraseSlots[p]);
  const pick = <K extends keyof (typeof slots)[number]>(key: K) => slots.map((s) => s[key]);
  const categories = pick('category');
  const atHome = agreed(pick('atHome'));
  const address = clean(me.address, 300);
  // Someone who is out must not be looked for at home.
  const hint = address && atHome !== 'no' ? address : null;

  return {
    schema_version: '1.0',
    incident_id: id,
    created_at: at,
    person: {
      name: clean(me.name, 120),
      age: age(me.age),
      sex: me.sex === 'male' || me.sex === 'female' || me.sex === 'other' ? me.sex : 'unknown',
      speech_disability: true,
      languages: me.languages.slice(0, 8),
    },
    emergency: {
      category: CATEGORY_ORDER.find((c) => categories.includes(c)) ?? 'unknown',
      subtypes: [...new Set(pick('subtype').filter((s) => s !== undefined))],
      who: agreed(pick('who')),
      people_count: null,
      conscious: 'unknown',
      breathing: agreed(pick('breathing')),
      bleeding: agreed(pick('bleeding')),
      alone: aloneConflict(ids) ? alone : agreed(pick('alone')),
      danger_present: agreed(pick('danger_present')),
    },
    location: {
      lat: fix?.lat ?? null,
      lon: fix?.lon ?? null,
      accuracy_m: fix?.accuracy_m ?? null,
      address_hint: hint,
      at_home: atHome,
      source: fix?.source ?? (atHome === 'yes' && hint ? 'home_address' : 'unknown'),
    },
    medical: {
      shared: medical !== null,
      conditions: medical ? list(medical.conditions) : [],
      medications: medical ? list(medical.medicines) : [],
      allergies: medical ? list(medical.allergies) : [],
      blood_group: medical ? clean(medical.blood, 8) : '',
      notes: medical ? clean(medical.notes, 500) : '',
    },
    evidence: said.map(({ phraseId, by, confidence, utterance }) => ({
      utterance: utterance ?? null,
      phrase_id: phraseId,
      confidence: by === 'user' ? 1 : (confidence ?? 0),
      tier: by === 'user' ? 3 : 1,
    })),
    user_confirmed: false,
    contacts_notified: contacts.map((c) => clean(c, 120)).filter(Boolean).slice(0, 5),
    incident_url: url,
  };
}
