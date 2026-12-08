// Hand-written stand-ins; Part 2 replaces them with the real composer.
import type { Locale } from '../strings/locales';
import type { PhraseId } from '../types';
import type { ScenarioId } from './scenarios';

/** One sentence. `from` links it to the chips that produced it, or to the profile. */
export type MessageLine = { text: string; from?: PhraseId[] | 'profile' };
export type RenderedMessage = { sms: string; long: MessageLine[] };

const LINK = 'https://evb.example/i/8KqZ';
const WHERE = '14/2 Diamond Harbour Rd, Behala';
const GEO = '22.4989,88.3185 +/-12m';

const frame = {
  en: {
    title: 'EMERGENCY',
    sentBy: 'Sent by an assistive app for a person with a speech disability',
    who: 'Arun Mukherjee, 58M.',
    profile: ['Arun Mukherjee, 58, male.', `Home: ${WHERE}.`, 'Previous stroke, on blood thinner.'],
    location: 'Location',
    medical: 'Medical: previous stroke, on blood thinner',
    live: 'Live details',
    end: '.',
  },
  bn: {
    title: 'জরুরি অবস্থা',
    sentBy: 'বাক্-প্রতিবন্ধকতা আছে এমন একজন ব্যক্তির জন্য একটি সহায়ক অ্যাপ থেকে পাঠানো হয়েছে',
    who: 'Arun Mukherjee, 58, পুরুষ।',
    profile: ['Arun Mukherjee, 58, পুরুষ।', `বাড়ি: ${WHERE}।`, 'আগে স্ট্রোক হয়েছিল, রক্ত পাতলা করার ওষুধ খান।'],
    location: 'অবস্থান',
    medical: 'চিকিৎসা তথ্য: আগে স্ট্রোক, রক্ত পাতলা করার ওষুধ',
    live: 'লাইভ তথ্য',
    end: '।',
  },
  hi: {
    title: 'आपातकाल',
    sentBy: 'बोलने में अक्षमता वाले व्यक्ति के लिए एक सहायक ऐप से भेजा गया',
    who: 'Arun Mukherjee, 58, पुरुष।',
    profile: ['Arun Mukherjee, 58, पुरुष।', `घर: ${WHERE}।`, 'पहले स्ट्रोक हो चुका है, खून पतला करने की दवा लेते हैं।'],
    location: 'स्थान',
    medical: 'मेडिकल: पहले स्ट्रोक, खून पतला करने की दवा',
    live: 'लाइव जानकारी',
    end: '।',
  },
};

type Body = { summary: string; lines: MessageLine[] };

const line = (text: string, ...from: PhraseId[]): MessageLine => (from.length ? { text, from } : { text });

const generic: Record<Locale, Body> = {
  en: { summary: 'Needs help, cannot speak clearly.', lines: [line('Needs help.'), line('Cannot speak clearly.')] },
  bn: {
    summary: 'সাহায্য দরকার, স্পষ্ট করে কথা বলতে পারছেন না।',
    lines: [line('সাহায্য দরকার।'), line('স্পষ্ট করে কথা বলতে পারছেন না।')],
  },
  hi: {
    summary: 'मदद चाहिए, साफ़ बोल नहीं पा रहे हैं।',
    lines: [line('मदद चाहिए।'), line('साफ़ बोल नहीं पा रहे हैं।')],
  },
};

const bodies: Record<ScenarioId, Record<Locale, Body>> = {
  clear: {
    en: {
      summary: 'Medical: chest pain. Person is ALONE. Breathing: unknown',
      lines: [
        line('Medical emergency: chest pain.', 'chest_pain'),
        line('The person is alone.', 'alone'),
        line('Breathing: Unknown.'),
      ],
    },
    bn: {
      summary: 'চিকিৎসা: বুকে ব্যথা। ব্যক্তি একা। শ্বাস: অজানা',
      lines: [
        line('জরুরি চিকিৎসা: বুকে ব্যথা।', 'chest_pain'),
        line('ব্যক্তি একা আছেন।', 'alone'),
        line('শ্বাস-প্রশ্বাস: অজানা।'),
      ],
    },
    hi: {
      summary: 'मेडिकल: सीने में दर्द। व्यक्ति अकेले हैं। साँस: अज्ञात',
      lines: [
        line('मेडिकल इमरजेंसी: सीने में दर्द।', 'chest_pain'),
        line('व्यक्ति अकेले हैं।', 'alone'),
        line('साँस: अज्ञात।'),
      ],
    },
  },
  // Assumes the user picks "Fire" from the three candidates.
  unsure: {
    en: {
      summary: 'Fire. Danger present. Alone: unknown',
      lines: [line('Fire.', 'fire'), line('There is danger.', 'fire'), line('Alone: Unknown.')],
    },
    bn: {
      summary: 'আগুন। বিপদ আছে। একা: অজানা',
      lines: [line('আগুন লেগেছে।', 'fire'), line('বিপদ আছে।', 'fire'), line('একা কিনা: অজানা।')],
    },
    hi: {
      summary: 'आग। खतरा है। अकेले: अज्ञात',
      lines: [line('आग लगी है।', 'fire'), line('खतरा है।', 'fire'), line('अकेले हैं या नहीं: अज्ञात।')],
    },
  },
  notHeard: generic,
  conflict: {
    en: {
      summary: 'Someone is hurt. Alone: unknown',
      lines: [line('Someone is hurt.', 'someone_hurt'), line('Alone: Unknown.', 'alone', 'someone_hurt')],
    },
    bn: {
      summary: 'কেউ আহত। একা: অজানা',
      lines: [line('কেউ আহত হয়েছেন।', 'someone_hurt'), line('একা কিনা: অজানা।', 'alone', 'someone_hurt')],
    },
    hi: {
      summary: 'कोई घायल है। अकेले: अज्ञात',
      lines: [line('कोई घायल है।', 'someone_hurt'), line('अकेले हैं या नहीं: अज्ञात।', 'alone', 'someone_hurt')],
    },
  },
  unknownAfterThree: generic,
};

const render = (locale: Locale, { summary, lines }: Body): RenderedMessage => {
  const f = frame[locale];
  const sentBy = `${f.sentBy}${f.end}`;
  return {
    sms: [
      `${f.title}. ${sentBy}`,
      `${f.who} ${summary}`,
      `${f.location}: ${WHERE} (${GEO})`,
      f.medical,
      `${f.live}: ${LINK}`,
    ].join('\n'),
    long: [...lines, ...f.profile.map((text) => ({ text, from: 'profile' as const })), { text: sentBy }],
  };
};

export const messages = Object.fromEntries(
  Object.entries(bodies).map(([scenario, byLocale]) => [
    scenario,
    Object.fromEntries(Object.entries(byLocale).map(([l, body]) => [l, render(l as Locale, body)])),
  ]),
) as Record<ScenarioId, Record<Locale, RenderedMessage>>;
