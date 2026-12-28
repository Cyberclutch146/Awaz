// A report in words: the lines on screen, the text messages and the call script. Fixed templates, nothing invented.
import type { Locale } from '../strings/locales';
import type { PhraseId } from '../types';
import type { Report } from './report.gen';
import { isGsm7, segments, toGsm7 } from './gsm';
import { aloneConflict } from './slots';
import { cantSpeak, sentences, unknowns, words } from './words';

/** One sentence. `from` links it to the phrases that produced it. */
export type MessageLine = { text: string; from?: PhraseId[] };

export const phraseIds = (report: Report): PhraseId[] => report.evidence.map((e) => e.phrase_id);

const named = (locale: Locale, report: Report) => report.person.name || words[locale].person;
const fillIn = (text: string, name: string) => text.replace('{name}', name);

/** What the person said, one sentence per phrase, then what is not known. */
export function messageLines(locale: Locale, report: Report): MessageLine[] {
  const say = sentences[locale];
  const ids = phraseIds(report);
  const lines: MessageLine[] = [];
  const conflict = aloneConflict(ids);

  // "Medical emergency" is said once; what follows is only the problem.
  let headed = false;
  const sentence = (id: PhraseId) => {
    const text = say[id] ?? say.help!;
    const [head, rest] = text.split(': ');
    if (!rest) return text;
    if (headed) return rest[0].toUpperCase() + rest.slice(1);
    headed = true;
    return `${head}: ${rest}`;
  };

  if (!ids.length) lines.push({ text: say.help! }, { text: cantSpeak[locale] });
  for (const id of ids) {
    if (conflict && (id === 'alone' || id === 'not_alone')) continue;
    lines.push({ text: sentence(id), from: [id] });
    if (id === 'fire') lines.push({ text: unknowns[locale].danger, from: [id] });
  }
  const { alone, breathing, category } = report.emergency;
  if (conflict) {
    const text = alone === 'yes' ? say.alone! : alone === 'no' ? say.not_alone! : unknowns[locale].alone;
    lines.push({ text, from: ids.filter((id) => ['alone', 'not_alone', 'someone_hurt'].includes(id)) });
  }
  // What was not said is written down as unknown, never left out or guessed.
  const medical = category === 'medical' && ids.some((id) => headedMedical(locale, id));
  if (medical && breathing === 'unknown') lines.push({ text: unknowns[locale].breathing });
  else if (ids.length && !conflict && alone === 'unknown') lines.push({ text: unknowns[locale].alone });
  return lines;
}

/** Phrases about the person's own body, where "is he breathing?" is the next question. */
const headedMedical = (locale: Locale, id: PhraseId) => sentences[locale][id]?.includes(': ') ?? false;

function medicalFacts({ medical }: Report) {
  return [...medical.conditions, ...medical.medications, ...medical.allergies, medical.blood_group].filter(Boolean);
}

/** The lines that come from the profile. An empty answer is sent as "Unknown". */
export function profileLines(locale: Locale, report: Report): string[] {
  const w = words[locale];
  const { person, location, medical } = report;
  const sex = person.sex === 'male' || person.sex === 'female' ? w[person.sex] : '';
  const who = [person.name || w.unknown, person.age === null ? '' : String(person.age), sex].filter(Boolean).join(', ');
  const lines = [`${who}${w.end}`];
  if (location.at_home !== 'no') lines.push(`${w.home}: ${location.address_hint ?? w.unknown}${w.end}`);
  lines.push(`${w.medical}: ${medicalFacts(report).join(', ') || w.unknown}${w.end}`);
  if (medical.notes) lines.push(`${w.notes}: ${medical.notes}${/[.।!?]$/.test(medical.notes) ? '' : w.end}`);
  return lines;
}

/** Sent with every message (FR-44). */
export const sentByLine = (locale: Locale) => `${words[locale].sentBy}${words[locale].end} ${words[locale].textBack}${words[locale].end}`;

// An emergency number gets English, which every control room reads and which costs a third of the parts.
const PARTS = { gsm: 3, other: 5 };
/** The most parts one message may take. A name in a script we cannot spell out makes even an English one longer. */
export const smsBudget = (locale: Locale, text: string) => (locale === 'en' && isGsm7(text) ? PARTS.gsm : PARTS.other);

const cut = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 3).trimEnd()}...`);
const round = (n: number) => Number(n.toFixed(5));

export function place(locale: Locale, { location: { lat, lon, accuracy_m } }: Report) {
  if (lat === null || lon === null) return words[locale].unknown;
  return `${round(lat)},${round(lon)}${accuracy_m === null ? '' : ` +/-${Math.round(accuracy_m)}m`}`;
}

type Size = { facts: number; address: number; lines: number; name: number; unknown: boolean };
// Given up in this order until the message fits. What happened, who, where and the link always stay.
const SIZES: Size[] = [
  { facts: 99, address: 300, lines: 99, name: 60, unknown: true },
  { facts: 4, address: 90, lines: 99, name: 60, unknown: true },
  { facts: 2, address: 60, lines: 8, name: 40, unknown: true },
  { facts: 1, address: 40, lines: 6, name: 30, unknown: true },
  { facts: 0, address: 40, lines: 5, name: 30, unknown: false },
  { facts: 0, address: 0, lines: 4, name: 24, unknown: false },
  { facts: 0, address: 0, lines: 3, name: 20, unknown: false },
  { facts: 0, address: 0, lines: 2, name: 16, unknown: false },
];

function smsAt(locale: Locale, report: Report, size: Size) {
  const w = words[locale];
  const { person, location } = report;
  const spell = (text: string) => (locale === 'en' ? toGsm7(text) : text);
  const all = messageLines(locale, report);
  const said = all.filter((l) => l.from || !report.evidence.length);
  const shown = said.slice(0, size.lines);
  const more = said.length - shown.length;
  const unknown = size.unknown ? all.filter((l) => !said.includes(l)) : [];
  const sex = person.sex === 'male' ? w.m : person.sex === 'female' ? w.f : '';
  const about = locale === 'en' ? `${person.age ?? ''}${sex}` : [person.age, sex].filter(Boolean).join(', ');
  const facts = medicalFacts(report).map((f) => cut(spell(f), 40));
  const known = location.lat !== null;
  // With no position the address is all there is, so it is never given up.
  const address = location.address_hint && cut(spell(location.address_hint), size.address || (known ? 0 : 40));
  return [
    `${w.emergency}: ${w.needed[report.emergency.category]}${w.end}`,
    `${[cut(spell(person.name), size.name) || w.person, about].filter(Boolean).join(', ')}${w.end} ${[...shown, ...unknown].map((l) => l.text).join(' ')}${more > 0 ? ` +${more} ${w.more}${w.end}` : ''}`,
    `${w.location}: ${place(locale, report)}${address && (size.address || !known) ? `${w.end} ${w.home}: ${address}` : ''}`,
    sentByLine(locale),
    ...(facts.length ? [`${w.medical}: ${size.facts ? facts.slice(0, size.facts).join(', ') + (facts.length > size.facts ? ` +${facts.length - size.facts}` : '') : w.seePage}`] : []),
    ...(report.incident_url ? [`${w.live}: ${report.incident_url}`] : []),
  ].join('\n');
}

/** The first message to the emergency number or to a contact, shortened until it fits its budget. */
export function smsText(locale: Locale, report: Report): string {
  let text = '';
  for (const size of SIZES) {
    text = smsAt(locale, report, size);
    if (segments(text) <= smsBudget(locale, text)) return text;
  }
  return text;
}

export type FollowUp = 'falseAlarm' | 'ok' | 'silent' | 'moved';

/** A later message about the same incident. */
export function followUpText(locale: Locale, kind: FollowUp, report: Report): string {
  const w = words[locale];
  const name = cut(named(locale, report), 40);
  const text = {
    falseAlarm: `${w.falseAlarm}${w.end} ${fillIn(w.ignore, name)}`,
    ok: fillIn(w.ok, name),
    silent: `${fillIn(w.silent, name)} ${w.location}: ${place(locale, report)}`,
    moved: `${fillIn(w.moved, name)}: ${place(locale, report)}`,
  }[kind];
  const full = report.incident_url && kind !== 'falseAlarm' ? `${text}\n${w.live}: ${report.incident_url}` : text;
  return locale === 'en' ? toGsm7(full) : full;
}

/**
 * What a caregiver hears when the phone rings (PRD Appendix B). It does not say an SMS arrived anywhere.
 * `keys`: only the server's calls can hear a key being pressed.
 */
export function relayScript(locale: Locale, report: Report, keys = true): string {
  const w = words[locale];
  const name = named(locale, report);
  const where = report.location.address_hint ? ` ${w.home}: ${report.location.address_hint}${w.end}` : '';
  const said = messageLines(locale, report).map((l) => l.text).join(' ');
  return `${fillIn(w.alert, name)} ${w.needed[report.emergency.category]}${w.end} ${fillIn(w.reported, name)}: ${said}${where} ${fillIn(w.cannotSpeak, name)}${keys ? ` ${w.press}` : ''}`;
}
