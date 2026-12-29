// What could stop a message or a call on this phone, looked up on the phone itself.
import { mayContact, type Locale, type StringKey } from '@awaz/shared';
import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import AwazNative from '../../modules/awaz-native';
import { useApp, useVoiceReady } from '../state/AppState';
import { useLocale } from '../theme/LocaleProvider';
import { voiceIsOld } from '../speech/voice';
import { API_URL } from './config';
import { permissionKeys, type PermissionKey } from './permissions';

export type Check = {
  key: 'page' | 'sim' | PermissionKey | 'contacts' | 'voice' | 'battery' | 'phrases';
  name: StringKey;
  /** Null: this build cannot tell. */
  ok: boolean | null;
  /** What is wrong, in one sentence. */
  wrong: StringKey;
  fix?: () => void;
};

type Phone = { sim: boolean; airplane: boolean; batteryFree: boolean };
const permissionNames: Record<PermissionKey, StringKey> = {
  mic: 'permissions.mic', location: 'home.location', sms: 'permissions.sms', phone: 'permissions.phone',
};

const readPhone = (): Phone | null => {
  try {
    return AwazNative?.phoneState() ?? null;
  } catch {
    return null;
  }
};

/** Like "Awaz Test 1.0.0-test (105)", as Android knows it. */
export const appVersion = ((): string | null => {
  try {
    return AwazNative?.appVersion() ?? null;
  } catch {
    return null;
  }
})();

export function useReadiness(go: (path: '/settings/code' | '/contacts?edit=1' | '/enroll/phrases' | '/consent?edit=1') => void) {
  const { locale } = useLocale();
  const { allowed, askFor, contacts, consent, isExample, code, codeWorks, checkCode } = useApp();
  const voice = useVoiceReady();
  const [phone, setPhone] = useState(readPhone);
  const [old, setOld] = useState(voiceIsOld);
  const [gps, setGps] = useState<boolean | null>(null);
  const [voices, setVoices] = useState<string[] | null>(null);

  const ask = useCallback(() => {
    Location.hasServicesEnabledAsync().then(setGps, () => setGps(null));
    AwazNative?.offlineVoices().then(setVoices, () => setVoices(null));
  }, []);
  const look = useCallback(() => {
    setPhone(readPhone());
    setOld(voiceIsOld());
    ask();
    checkCode(code);
  }, [ask, checkCode, code]);
  useEffect(() => {
    ask();
    // Coming back from the phone's settings.
    const listener = AppState.addEventListener('change', (state) => state === 'active' && look());
    return () => listener.remove();
  }, [ask, look]);

  const checks: Check[] = [
    {
      key: 'sim', name: 'ready.sim', ok: phone && phone.sim && !phone.airplane,
      wrong: phone?.airplane ? 'ready.airplane' : 'ready.simBad', fix: () => Linking.openSettings(),
    },
    ...permissionKeys.map((key): Check => {
      const off = key === 'location' && gps === false && allowed.location === 'yes';
      const refused = key === 'location' && !consent.location;
      return {
        key, name: permissionNames[key], ok: allowed[key] === 'yes' && !off && !refused,
        wrong: off && !refused ? 'ready.gps' : 'ready.notAllowed',
        // Android asks the question itself, once; after that only its settings help.
        fix: refused ? () => go('/consent?edit=1') : off ? () => void Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS').catch(() => Linking.openSettings()) : () => void askFor(key),
      };
    }),
    {
      key: 'contacts', name: 'ready.contacts', ok: isExample || contacts.some((c) => mayContact(c.phone, 'anyone') !== null),
      wrong: 'ready.contactsBad', fix: () => go('/contacts?edit=1'),
    },
    {
      key: 'voice', name: 'ready.voice', ok: voices && hasVoice(voices, locale), wrong: 'ready.voiceBad',
      fix: () => void Linking.sendIntent('com.android.settings.TTS_SETTINGS').catch(() => Linking.openSettings()),
    },
    { key: 'battery', name: 'ready.battery', ok: phone && phone.batteryFree, wrong: 'ready.batteryBad', fix: () => AwazNative?.openBatterySettings() },
    { key: 'phrases', name: 'ready.phrases', ok: voice && !(old && !isExample), wrong: voice ? 'ready.phrasesOld' : 'ready.phrasesBad', fix: () => go(consent.voice ? '/enroll/phrases' : '/consent?edit=1') },
    ...(API_URL ? [{ key: 'page', name: 'ready.page', ok: codeWorks === 'yes' || (codeWorks === 'no' || !code ? false : null), wrong: code ? 'ready.pageBad' : 'ready.pageNone', fix: () => go('/settings/code') } as const] : []),
  ];
  return { checks, wrong: checks.filter((c) => c.ok === false), look };
}

const hasVoice = (voices: string[], locale: Locale) => voices.includes(locale);
