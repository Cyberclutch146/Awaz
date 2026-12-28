import type { Incident, Report } from '../types';
import { fillReport, type Said } from '../report';
import { profile } from './profile';

const at = (time: string) => `2026-12-08T${time}+05:30`;

export const makeReport = (id: string, time: string, said: Said[]): Report => ({
  ...fillReport({
    id: `inc_${id}`, at: at(time), said, me: profile.me, medical: profile.medical, fix: profile.fix,
    contacts: ['Mitali'], url: `https://awaz.invalid/i/${id}`,
  }),
  user_confirmed: true,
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
    report: makeReport('8KqZ', '14:03:22', [{ phraseId: 'chest_pain', by: 'voice', confidence: 0.91, utterance: 1 }, { phraseId: 'alone', by: 'voice', confidence: 0.84, utterance: 2 }]),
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
    report: makeReport('F3mT', '13:41:05', [{ phraseId: 'fire', by: 'voice', confidence: 0.52, utterance: 1 }]),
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
    report: makeReport('P9xa', '10:12:40', [{ phraseId: 'fell', by: 'voice', confidence: 0.88, utterance: 1 }]),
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
    report: makeReport('L2cd', '09:05:11', []),
    channels: sent,
    messages: [],
    timeline: [
      { at: at('09:05:11'), kind: 'created' },
      { at: at('09:05:34'), kind: 'falseAlarm' },
    ],
  },
];
