// Every word Awaz can send, in each language. Bengali and Hindi need a native speaker before release.
import type { Locale } from '../strings/locales';
import type { PhraseId } from '../types';

type Sentences = Partial<Record<PhraseId, string>>;

export const sentences: Record<Locale, Sentences> = {
  en: {
    help: 'Needs help.', ambulance: 'Needs an ambulance.', police: 'Needs the police.', fire: 'Fire.',
    chest_pain: 'Medical emergency: chest pain.', cant_breathe: "Medical emergency: can't breathe.",
    fell: 'Medical emergency: a fall.', stroke: 'Medical emergency: possible stroke.',
    bleeding: 'Medical emergency: bleeding.', seizure: 'Medical emergency: seizure.',
    dizzy: 'Medical emergency: dizzy.', pain: 'Medical emergency: pain.', accident: 'Accident.',
    someone_hurt: 'Someone is hurt.', alone: 'The person is alone.', not_alone: 'Someone is with the person.',
    at_home: 'The person is at home.', outside: 'The person is outside.', danger: 'The person is in danger.',
    thief: 'Thief or break-in.',
  },
  bn: {
    help: 'সাহায্য দরকার।', ambulance: 'অ্যাম্বুলেন্স দরকার।', police: 'পুলিশ দরকার।', fire: 'আগুন লেগেছে।',
    chest_pain: 'জরুরি চিকিৎসা: বুকে ব্যথা।', cant_breathe: 'জরুরি চিকিৎসা: শ্বাস নিতে পারছেন না।',
    fell: 'জরুরি চিকিৎসা: পড়ে গেছেন।', stroke: 'জরুরি চিকিৎসা: স্ট্রোক হতে পারে।',
    bleeding: 'জরুরি চিকিৎসা: রক্ত পড়ছে।', seizure: 'জরুরি চিকিৎসা: খিঁচুনি।',
    dizzy: 'জরুরি চিকিৎসা: মাথা ঘুরছে।', pain: 'জরুরি চিকিৎসা: ব্যথা।', accident: 'দুর্ঘটনা।',
    someone_hurt: 'কেউ আহত হয়েছেন।', alone: 'ব্যক্তি একা আছেন।', not_alone: 'ব্যক্তির সঙ্গে কেউ আছেন।',
    at_home: 'ব্যক্তি বাড়িতে আছেন।', outside: 'ব্যক্তি বাইরে আছেন।', danger: 'ব্যক্তি বিপদে আছেন।',
    thief: 'চোর ঢুকেছে।',
  },
  hi: {
    help: 'मदद चाहिए।', ambulance: 'एम्बुलेंस चाहिए।', police: 'पुलिस चाहिए।', fire: 'आग लगी है।',
    chest_pain: 'मेडिकल इमरजेंसी: सीने में दर्द।', cant_breathe: 'मेडिकल इमरजेंसी: साँस नहीं आ रही।',
    fell: 'मेडिकल इमरजेंसी: गिर गए हैं।', stroke: 'मेडिकल इमरजेंसी: स्ट्रोक हो सकता है।',
    bleeding: 'मेडिकल इमरजेंसी: खून बह रहा है।', seizure: 'मेडिकल इमरजेंसी: दौरा।',
    dizzy: 'मेडिकल इमरजेंसी: चक्कर आ रहा है।', pain: 'मेडिकल इमरजेंसी: दर्द।', accident: 'दुर्घटना।',
    someone_hurt: 'कोई घायल है।', alone: 'व्यक्ति अकेले हैं।', not_alone: 'व्यक्ति के साथ कोई है।',
    at_home: 'व्यक्ति घर पर हैं।', outside: 'व्यक्ति बाहर हैं।', danger: 'व्यक्ति खतरे में हैं।',
    thief: 'चोर घुसा है।',
  },
};

export const unknowns = {
  en: { breathing: 'Breathing: Unknown.', alone: 'Alone: Unknown.', danger: 'There is danger.' },
  bn: { breathing: 'শ্বাস-প্রশ্বাস: অজানা।', alone: 'একা কিনা: অজানা।', danger: 'বিপদ আছে।' },
  hi: { breathing: 'साँस: अज्ञात।', alone: 'अकेले हैं या नहीं: अज्ञात।', danger: 'खतरा है।' },
};

export const cantSpeak = {
  en: 'Cannot speak clearly.',
  bn: 'স্পষ্ট করে কথা বলতে পারছেন না।',
  hi: 'साफ़ बोल नहीं पा रहे हैं।',
};

export const words = {
  en: {
    emergency: 'EMERGENCY', falseAlarm: 'FALSE ALARM', sentBy: 'Sent by an assistive app for a person with a speech disability', textBack: 'Please text back',
    person: 'A person', reported: '{name} reported',
    male: 'male', female: 'female', m: 'M', f: 'F',
    home: 'Home', location: 'Location', medical: 'Medical', blood: 'Blood group', notes: 'Notes', live: 'Live details', unknown: 'Unknown', more: 'more',
    seePage: 'see the link', end: '.',
    ignore: '{name} is not in danger. Please ignore the earlier message.', ok: '{name} says they are OK now.',
    silent: '{name} is not responding.', moved: 'Better location for {name}',
    alert: 'This is an emergency alert from the Awaz app for {name}.',
    needed: { medical: 'Ambulance needed', fire: 'Fire brigade needed', crime: 'Police needed', accident: 'Police and ambulance needed', other: 'Help needed', unknown: 'Help needed' },
    cannotSpeak: '{name} cannot speak clearly. Please send a text message.',
    press: 'Press 1 if you are going to help. Press 2 to hear this again.',
  },
  bn: {
    emergency: 'জরুরি অবস্থা', falseAlarm: 'ভুল সতর্কতা', sentBy: 'বাক্-প্রতিবন্ধী ব্যক্তির সহায়ক অ্যাপ থেকে', textBack: 'মেসেজে উত্তর দিন',
    person: 'একজন ব্যক্তি', reported: '{name} জানিয়েছেন',
    male: 'পুরুষ', female: 'মহিলা', m: 'পুরুষ', f: 'মহিলা',
    home: 'বাড়ি', location: 'অবস্থান', medical: 'চিকিৎসা তথ্য', blood: 'রক্তের গ্রুপ', notes: 'নোট', live: 'লাইভ তথ্য', unknown: 'অজানা', more: 'আরও',
    seePage: 'লিঙ্কে দেখুন', end: '।',
    ignore: '{name} বিপদে নেই। আগের বার্তাটি উপেক্ষা করুন।', ok: '{name} জানিয়েছেন এখন ঠিক আছেন।',
    silent: '{name} সাড়া দিচ্ছেন না।', moved: '{name}-এর আরও সঠিক অবস্থান',
    alert: 'এটি {name}-এর জন্য Awaz অ্যাপ থেকে একটি জরুরি বার্তা।',
    needed: { medical: 'অ্যাম্বুলেন্স দরকার', fire: 'দমকল দরকার', crime: 'পুলিশ দরকার', accident: 'পুলিশ ও অ্যাম্বুলেন্স দরকার', other: 'সাহায্য দরকার', unknown: 'সাহায্য দরকার' },
    cannotSpeak: '{name} স্পষ্ট করে কথা বলতে পারেন না। দয়া করে মেসেজ পাঠান।',
    press: 'সাহায্য করতে গেলে ১ টিপুন। আবার শুনতে ২ টিপুন।',
  },
  hi: {
    emergency: 'आपातकाल', falseAlarm: 'गलत चेतावनी', sentBy: 'बोलने में अक्षम व्यक्ति के सहायक ऐप से', textBack: 'मैसेज से जवाब दें',
    person: 'एक व्यक्ति', reported: '{name} ने बताया',
    male: 'पुरुष', female: 'महिला', m: 'पुरुष', f: 'महिला',
    home: 'घर', location: 'स्थान', medical: 'मेडिकल', blood: 'ब्लड ग्रुप', notes: 'नोट', live: 'लाइव जानकारी', unknown: 'अज्ञात', more: 'और',
    seePage: 'लिंक में देखें', end: '।',
    ignore: '{name} खतरे में नहीं हैं। पिछले संदेश पर ध्यान न दें।', ok: '{name} ने बताया कि वे अब ठीक हैं।',
    silent: '{name} जवाब नहीं दे रहे हैं।', moved: '{name} का ज़्यादा सही स्थान',
    alert: 'यह {name} के लिए Awaz ऐप से एक आपातकालीन संदेश है।',
    needed: { medical: 'एम्बुलेंस चाहिए', fire: 'दमकल चाहिए', crime: 'पुलिस चाहिए', accident: 'पुलिस और एम्बुलेंस चाहिए', other: 'मदद चाहिए', unknown: 'मदद चाहिए' },
    cannotSpeak: '{name} को साफ़ बोलने में दिक्कत है। कृपया मैसेज भेजें।',
    press: 'अगर आप मदद के लिए जा रहे हैं तो 1 दबाएँ। दोबारा सुनने के लिए 2 दबाएँ।',
  },
};
