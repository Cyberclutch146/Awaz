import type { Report } from './report/report.gen';
import type { StringKey } from './strings/t';

export type PhraseId = StringKey extends infer K ? (K extends `phrase.${infer Id}` ? Id : never) : never;

// PRD section 11.5, report schema v1. The JSON Schema in schema/ is the source; the server checks against the same file.
export type { Report } from './report/report.gen';

export type Phrase = { id: PhraseId; kind: 'emergency' | 'reply' | 'close'; key: StringKey };

export type Candidate = { phraseId: PhraseId; confidence: number };

export type Channel = 'sms112' | 'caregiverCall' | 'caregiverSms' | 'incidentPage' | 'call112';

/** For a message `delivered` means that it left this phone; for a call, that somebody answered. See `statusKey`. */
/** `noStart`: Android was asked, and no call began. */
export type NotCalled = 'notAllowed' | 'noSim' | 'airplane' | 'noStart';

export type ChannelAttempt = {
  channel: Channel;
  status: 'queued' | 'sending' | 'delivered' | 'retrying' | 'failed';
  retryInSeconds?: number;
  /** Nothing really went out: this build only shows how it would look. */
  pretend?: boolean;
  /** It went, but the phone never confirmed it. */
  unsure?: boolean;
  /** The other phone has confirmed that the message is there. */
  arrived?: boolean;
  /** The server wrote to them, not this phone. */
  server?: boolean;
  /** The phone rang them, and nobody is known to have answered. */
  rang?: boolean;
  /** Why a call was not made. */
  why?: NotCalled;
  /** The server did not take this phone's code. */
  refused?: boolean;
  /** Who it is about, when that is not simply the first contact. */
  name?: string;
};

/** `app` is Awaz itself, when it reports that the person is not responding. */
export type Message = { from: 'user' | 'app' | 'dispatcher' | 'caregiver'; text: string; at: string; /** When the phone in need had it. */ received?: string };

export type TimelineEvent = {
  at: string;
  kind: 'created' | 'delivered' | 'failed' | 'question' | 'reply' | 'acknowledged' | 'closed' | 'falseAlarm' | 'silent' | 'moved' | 'taken';
  channel?: Channel;
  name?: string;
  /** Tells one browser that pressed "I'm going" from another. */
  helper?: string;
  /** Made up by a simulated phone company. */
  pretend?: boolean;
};

export type Incident = {
  id: string;
  status: 'sending' | 'retrying' | 'active' | 'closed' | 'falseAlarm';
  report: Report;
  channels: ChannelAttempt[];
  messages: Message[];
  timeline: TimelineEvent[];
  /** Set while the phone in need is out of touch: when it was last heard. */
  phoneQuietSince?: string;
  /** Made by a test build: nobody is in danger. */
  test?: boolean;
  /** The dispatcher who has it. */
  takenBy?: string;
};
