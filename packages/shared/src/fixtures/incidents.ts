import type { Incident, Report } from '../types';
import { profile } from './profile';

const at = (time: string) => `2026-12-08T${time}+05:30`;

const unknown: Report['emergency'] = {
  category: 'unknown',
  subtypes: [],
  who: 'unknown',
  people_count: 1,
  conscious: 'unknown',
  breathing: 'unknown',
  bleeding: 'unknown',
  alone: 'unknown',
  danger_present: 'unknown',
};

export const makeReport = (
  id: string,
  time: string,
  emergency: Partial<Report['emergency']>,
  evidence: Report['evidence'] = [],
): Report => ({
  schema_version: '1.0',
  incident_id: `inc_${id}`,
  created_at: at(time),
  person: profile.person,
  emergency: { ...unknown, ...emergency },
  location: profile.location,
  medical: profile.medical,
  evidence,
  user_confirmed: true,
  contacts_notified: profile.contacts.map((c) => c.phone),
  incident_url: `https://evb.example/i/${id}`,
});

const sent: Incident['channels'] = [
  { channel: 'sms112', status: 'delivered' },
  { channel: 'caregiverCall', status: 'delivered' },
  { channel: 'caregiverSms', status: 'delivered' },
  { channel: 'incidentPage', status: 'delivered' },
];

export const incidents: Incident[] = [
  {
    id: '8KqZ',
    status: 'active',
    report: makeReport('8KqZ', '14:03:22', { category: 'medical', subtypes: ['chest_pain'], who: 'self', alone: 'yes' }, [
      { utterance: 1, phrase_id: 'chest_pain', confidence: 0.91, tier: 1 },
      { utterance: 2, phrase_id: 'alone', confidence: 0.84, tier: 1 },
    ]),
    channels: sent,
    messages: [
      { from: 'dispatcher', text: 'Are you able to open the door?', at: at('14:04:10') },
      { from: 'user', text: 'No', at: at('14:04:31') },
    ],
    timeline: [
      { at: at('14:03:22'), kind: 'created' },
      { at: at('14:03:24'), kind: 'delivered', channel: 'sms112' },
      { at: at('14:03:26'), kind: 'delivered', channel: 'incidentPage' },
      { at: at('14:04:10'), kind: 'question' },
      { at: at('14:04:31'), kind: 'reply' },
    ],
  },
  {
    id: 'F3mT',
    status: 'active',
    report: makeReport('F3mT', '13:41:05', { category: 'fire', danger_present: 'yes' }, [
      { utterance: 1, phrase_id: 'fire', confidence: 0.52, tier: 1 },
    ]),
    channels: sent,
    messages: [],
    timeline: [
      { at: at('13:41:05'), kind: 'created' },
      { at: at('13:41:08'), kind: 'delivered', channel: 'sms112' },
    ],
  },
  {
    id: 'P9xa',
    status: 'closed',
    report: makeReport('P9xa', '10:12:40', { category: 'medical', subtypes: ['fall'], who: 'self', alone: 'yes' }, [
      { utterance: 1, phrase_id: 'fell', confidence: 0.88, tier: 1 },
    ]),
    channels: sent,
    messages: [],
    timeline: [
      { at: at('10:12:40'), kind: 'created' },
      { at: at('10:14:02'), kind: 'acknowledged' },
      { at: at('10:52:19'), kind: 'closed' },
    ],
  },
  {
    id: 'L2cd',
    status: 'falseAlarm',
    report: makeReport('L2cd', '09:05:11', {}),
    channels: sent,
    messages: [],
    timeline: [
      { at: at('09:05:11'), kind: 'created' },
      { at: at('09:05:34'), kind: 'falseAlarm' },
    ],
  },
];
