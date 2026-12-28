import Ajv from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { generate } from '../../scripts/gen-report-type.mjs';
import schema from '../../schema/report.v1.json';
import { grid } from '../fixtures/grid';
import { incidents } from '../fixtures/incidents';
import { phrases } from '../fixtures/phrases';
import { profile } from '../fixtures/profile';
import type { Locale } from '../strings/locales';
import type { PhraseId, Report } from '../types';
import { fillReport, type FillInput } from './fill';
import { isGsm7, segments, toGsm7 } from './gsm';
import { toLatin } from './latin';
import { followUpText, messageLines, place, profileLines, relayScript, smsBudget, smsText } from './render';
import { aloneConflict, phraseSlots } from './slots';

const locales: Locale[] = ['en', 'bn', 'hi'];
const base: FillInput = {
  id: 'inc_test', at: '2026-12-28T14:03:22+05:30', said: [], me: profile.me, medical: profile.medical, fix: profile.fix,
  contacts: ['Mitali'], url: 'https://awaz.invalid/i/' + 'k'.repeat(22),
};
const heard = (...ids: PhraseId[]) => ids.map((phraseId, i) => ({ phraseId, by: 'voice' as const, confidence: 0.9, utterance: i + 1 }));
const make = (ids: PhraseId[], more: Partial<FillInput> = {}) => fillReport({ ...base, said: heard(...ids), ...more });
const text = (report: Report, locale: Locale = 'en') => messageLines(locale, report).map((l) => l.text);

const ajv = new Ajv({ allErrors: true });
addFormats(ajv);
const valid = ajv.compile(schema);
const check = (report: Report) => expect(valid(report), JSON.stringify(valid.errors)).toBe(true);

describe('the schema', () => {
  test('is what the TypeScript type was generated from', async () => {
    expect(readFileSync(new URL('./report.gen.ts', import.meta.url), 'utf8')).toBe(await generate());
  });
  test('knows every phrase', () => {
    expect(schema.properties.evidence.items.properties.phrase_id.enum).toEqual(phrases.map((p) => p.id));
  });
  test('accepts the fixtures, every phrase alone, and an empty profile', () => {
    for (const i of incidents) check(i.report);
    for (const p of phrases) check(make([p.id]));
    check(make([], {
      me: { name: '', age: '', sex: null, address: '', languages: [] }, medical: null, fix: null, contacts: [], url: '',
    }));
  });
});

describe('filling in the report', () => {
  test('phrases set what they say and nothing else', () => {
    expect(make(['chest_pain', 'alone']).emergency).toEqual({
      category: 'medical', subtypes: ['chest_pain'], who: 'self', people_count: null, conscious: 'unknown',
      breathing: 'unknown', bleeding: 'unknown', alone: 'yes', danger_present: 'unknown',
    });
    expect(make(['fire']).emergency).toMatchObject({ category: 'fire', danger_present: 'yes', alone: 'unknown', who: 'unknown' });
    expect(make(['cant_breathe']).emergency).toMatchObject({ breathing: 'difficulty', who: 'self' });
    expect(make(['bleeding']).emergency.bleeding).toBe('yes');
  });
  test('no phrase, or only a cry for help, stays unknown', () => {
    expect(make([]).emergency.category).toBe('unknown');
    expect(make(['help']).emergency).toMatchObject({ category: 'unknown', subtypes: [], who: 'unknown' });
  });
  test('two emergencies: the worse one names it, both are kept', () => {
    const r = make(['thief', 'bleeding', 'fire']);
    expect(r.emergency.category).toBe('fire');
    expect(r.evidence.map((e) => e.phrase_id)).toEqual(['thief', 'bleeding', 'fire']);
    expect(text(r).join(' ')).toMatch(/Thief.*bleeding.*Fire/);
  });
  test('a conflict is unknown until it is answered, and the evidence stays', () => {
    expect(make(['alone', 'someone_hurt']).emergency).toMatchObject({ alone: 'unknown', who: 'unknown' });
    expect(make(['alone', 'someone_hurt'], { alone: 'yes' }).emergency.alone).toBe('yes');
    expect(make(['alone', 'someone_hurt'], { alone: 'no' }).evidence).toHaveLength(2);
    // The answer counts only where the question was asked.
    expect(make(['fire'], { alone: 'yes' }).emergency.alone).toBe('unknown');
  });
  test('coordinates are always kept; "outside" takes the home address away', () => {
    expect(make(['at_home']).location).toMatchObject({ lat: 22.4989, at_home: 'yes', source: 'gps', address_hint: profile.me.address });
    expect(make(['outside']).location).toMatchObject({ lat: 22.4989, at_home: 'no', address_hint: null });
    expect(make(['at_home'], { fix: null }).location).toMatchObject({ lat: null, source: 'home_address' });
    expect(make([], { fix: null }).location.source).toBe('unknown');
    expect(make(['at_home', 'outside']).location).toMatchObject({ at_home: 'unknown', address_hint: profile.me.address });
  });
  test('health details go only with a yes', () => {
    const r = make(['chest_pain'], { medical: null });
    expect(r.medical).toEqual({ shared: false, conditions: [], medications: [], allergies: [], blood_group: '', notes: '' });
    expect(JSON.stringify(r)).not.toMatch(/stroke|thinner|B\+/);
  });
  test('evidence says how each phrase got there', () => {
    const r = fillReport({ ...base, said: [{ phraseId: 'fire', by: 'voice', confidence: 0.8, utterance: 2 }, { phraseId: 'alone', by: 'user' }] });
    expect(r.evidence).toEqual([
      { utterance: 2, phrase_id: 'fire', confidence: 0.8, tier: 1 },
      { utterance: null, phrase_id: 'alone', confidence: 1, tier: 3 },
    ]);
  });
  test('odd typing does no harm', () => {
    const r = make([], { me: { ...profile.me, name: '  Arun \n M ', age: 'fifty' }, medical: { ...profile.medical, conditions: ' a,, b ;\n c ' } });
    expect(r.person).toMatchObject({ name: 'Arun M', age: null });
    expect(r.medical.conditions).toEqual(['a', 'b', 'c']);
    check(make([], { me: { ...profile.me, name: 'x'.repeat(5000), address: 'y'.repeat(5000), age: '999' } }));
  });
});

describe('the message on screen', () => {
  test('every picture and emergency phrase makes its own line, linked to it', () => {
    const ids = [...grid.map((g) => g.phraseId), ...phrases.filter((p) => p.kind === 'emergency').map((p) => p.id)];
    for (const l of locales) for (const id of ids) expect(messageLines(l, make([id]))[0].from, id).toEqual([id]);
  });
  test('the usual cases', () => {
    expect(text(make(['chest_pain', 'alone']))).toEqual(['Medical emergency: chest pain.', 'The person is alone.', 'Breathing: Unknown.']);
    expect(text(make(['fire']))).toEqual(['Fire.', 'There is danger.', 'Alone: Unknown.']);
    expect(text(make([]))).toEqual(['Needs help.', 'Cannot speak clearly.']);
    expect(text(make(['chest_pain', 'fell', 'alone']))).toEqual([
      'Medical emergency: chest pain.', 'A fall.', 'The person is alone.', 'Breathing: Unknown.',
    ]);
    expect(text(make(['cant_breathe']))).not.toContain('Breathing: Unknown.');
  });
  test('a conflict follows the answer', () => {
    const ids: PhraseId[] = ['alone', 'someone_hurt'];
    expect(aloneConflict(ids)).toBe(true);
    expect(text(make(ids))).toEqual(['Someone is hurt.', 'Alone: Unknown.']);
    expect(text(make(ids, { alone: 'yes' }))).toContain('The person is alone.');
    expect(text(make(ids, { alone: 'no' }))).toContain('Someone is with the person.');
  });
  test('the profile lines say what was typed in, and Unknown for what was not', () => {
    expect(profileLines('en', make([]))).toEqual([
      'Arun Mukherjee, 58, male.', 'Home: 14/2 Diamond Harbour Rd, Behala.', 'Medical: previous stroke, hypertension, blood thinner, B+.',
    ]);
    const empty = make([], { me: { name: '', age: '', sex: 'noSay', address: '', languages: [] }, medical: null });
    expect(profileLines('en', empty)).toEqual(['Unknown.', 'Home: Unknown.', 'Medical: Unknown.']);
    expect(profileLines('en', make(['outside'])).join()).not.toContain('Behala');
    expect(profileLines('en', make([], { medical: { ...profile.medical, notes: 'Has a pacemaker' } }))).toContain('Notes: Has a pacemaker.');
  });
});

describe('text messages', () => {
  const all = phrases.filter((p) => p.kind === 'emergency').map((p) => p.id);
  const long = { me: { ...profile.me, name: 'Anandamayee Venkatanarasimharajuvaripeta '.repeat(2), address: 'Flat 12, Block C, '.repeat(16) }, medical: { conditions: 'chronic obstructive something, '.repeat(9), medicines: 'medicine with a long name, '.repeat(9), allergies: 'penicillin', blood: 'AB-', notes: 'n'.repeat(500) } };
  const bengali = { me: { ...profile.me, name: 'অরুণ মুখোপাধ্যায়', address: '১৪/২ ডায়মন্ড হারবার রোড, বেহালা, কলকাতা' } };
  test('GSM-7 counting', () => {
    expect([segments('a'.repeat(160)), segments('a'.repeat(161)), segments('a'.repeat(307))]).toEqual([1, 2, 3]);
    expect([segments('ব'.repeat(70)), segments('ব'.repeat(71))]).toEqual([1, 2]);
    expect(segments('€'.repeat(81))).toBe(2);
    expect(toGsm7('José “x” 5±2 ₹10')).toBe('José "x" 5+/-2 Rs 10');
    expect(toGsm7('Zoë Świątek')).toBe('Zoe Swiatek');
    expect(isGsm7(toGsm7('王小明'))).toBe(false);
  });
  test('Bengali and Hindi names are spelled out for an English message', () => {
    expect(toLatin('অরুণ মুখার্জি')).toBe('Arun Mukharji');
    expect(toLatin('মিতালী')).toBe('Mitali');
    expect(toLatin('१४/२ लाजपत नगर')).toBe('14/2 Lajapat Nagar');
    expect(toLatin('ঢাকা রোড, বেহালা')).toBe('Dhaka Rod, Behala');
    expect(toLatin('Arun')).toBe('Arun');
    expect(isGsm7(smsText('en', make(['fire'], bengali)))).toBe(true);
    expect(smsText('bn', make(['fire'], bengali))).toContain('অরুণ');
  });
  test('the message to the emergency number', () => {
    expect(smsText('en', make(['chest_pain', 'alone']))).toMatchInlineSnapshot(`
      "EMERGENCY: Ambulance needed.
      Arun Mukherjee, 58M. Medical emergency: chest pain. The person is alone. Breathing: Unknown.
      Location: 22.4989,88.3185 +/-12m. Home: 14/2 Diamond Harbour Rd, Behala
      Sent by an assistive app for a person with a speech disability. Please text back.
      Medical: previous stroke, hypertension, blood thinner, B+
      Live details: https://awaz.invalid/i/kkkkkkkkkkkkkkkkkkkkkk"
    `);
  });
  test.each(locales)('%s: any message fits its budget and keeps what matters', (locale) => {
    for (const ids of [[], ['chest_pain', 'alone'], ['fire'], all.slice(0, 12), all] as PhraseId[][]) {
      for (const more of [{}, long, bengali, { ...long, fix: null }, { medical: null }]) {
        const report = make(ids, more);
        const sms = smsText(locale, report);
        expect(segments(sms), sms).toBeLessThanOrEqual(smsBudget(locale, sms));
        expect(sms).toContain(report.incident_url);
        expect(sms).toContain(place(locale, report));
        expect(sms).toContain(messageLines(locale, report)[0].text);
        expect(sms).toContain((locale === 'en' ? toLatin(report.person.name) : report.person.name).slice(0, 10));
        expect(sms).not.toContain('±');
        if (!report.location.lat && report.location.address_hint) expect(sms).toContain((locale === 'en' ? toLatin(report.location.address_hint) : report.location.address_hint).slice(0, 20));
      }
    }
  });
  test('English stays in GSM-7 for a name in Latin letters', () => {
    for (const p of phrases) expect(isGsm7(smsText('en', make([p.id])))).toBe(true);
  });
  test('says how many phrases it left out', () => {
    expect(smsText('en', make(all, long))).toMatch(/\+\d+ more\./);
  });
  test('follow-ups are short and name the person', () => {
    for (const l of locales) for (const k of ['falseAlarm', 'ok', 'silent', 'moved'] as const) {
      const sms = followUpText(l, k, make(['fire']));
      expect(sms).toContain('Arun');
      expect(segments(sms), sms).toBeLessThanOrEqual(l === 'en' ? 1 : 3);
    }
    expect(followUpText('en', 'falseAlarm', make([], { me: { ...profile.me, name: '' } }))).toBe('FALSE ALARM. A person is not in danger. Please ignore the earlier message.');
  });
  test('the call script says who, what, where and which key to press', () => {
    const script = relayScript('en', make(['chest_pain']));
    expect(script).toMatch(/^This is an emergency alert from the Awaz app for Arun Mukherjee\..*chest pain.*Behala.*Press 1/);
    expect(script).not.toMatch(/112/);
  });
});

test('every phrase has slots', () => {
  expect(Object.keys(phraseSlots).sort()).toEqual(phrases.map((p) => p.id).sort());
});
