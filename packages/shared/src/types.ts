import type { StringKey } from './strings/t';

export type PhraseId = StringKey extends infer K ? (K extends `phrase.${infer Id}` ? Id : never) : never;

type YesNo = 'yes' | 'no' | 'unknown';

// PRD section 11.5, report schema v1. Location keeps coordinates whenever they are known (D8).
export type Report = {
  schema_version: '1.0';
  incident_id: string;
  created_at: string;
  person: {
    name: string;
    age: number;
    sex: 'male' | 'female' | 'other';
    speech_disability: boolean;
    languages: string[];
  };
  emergency: {
    category: 'medical' | 'fire' | 'crime' | 'accident' | 'other' | 'unknown';
    subtypes: string[];
    who: 'self' | 'other' | 'unknown';
    people_count: number;
    conscious: YesNo;
    breathing: 'normal' | 'difficulty' | 'no' | 'unknown';
    bleeding: YesNo;
    alone: YesNo;
    danger_present: YesNo;
  };
  location: {
    lat: number | null;
    lon: number | null;
    accuracy_m: number | null;
    address_hint: string | null;
    source: 'gps' | 'last_known' | 'home_address';
  };
  medical: { conditions: string[]; medications: string[]; allergies: string[]; blood_group: string };
  evidence: { utterance: number; phrase_id: PhraseId; confidence: number; tier: 1 | 2 }[];
  user_confirmed: boolean;
  contacts_notified: string[];
  incident_url: string;
};

export type Phrase = { id: PhraseId; kind: 'emergency' | 'reply' | 'close'; key: StringKey };

export type Candidate = { phraseId: PhraseId; confidence: number };

export type Channel = 'sms112' | 'caregiverCall' | 'caregiverSms' | 'incidentPage' | 'call112';

export type ChannelAttempt = {
  channel: Channel;
  status: 'queued' | 'sending' | 'delivered' | 'retrying' | 'failed';
  retryInSeconds?: number;
};

export type Message = { from: 'user' | 'dispatcher' | 'caregiver'; text: string; at: string };

export type TimelineEvent = {
  at: string;
  kind: 'created' | 'delivered' | 'failed' | 'question' | 'reply' | 'acknowledged' | 'closed' | 'falseAlarm';
  channel?: Channel;
};

export type Incident = {
  id: string;
  status: 'sending' | 'retrying' | 'active' | 'closed' | 'falseAlarm';
  report: Report;
  channels: ChannelAttempt[];
  messages: Message[];
  timeline: TimelineEvent[];
};
