// What the phone allows, asked of the phone itself: a permission can be taken back in its settings at any time.
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, PermissionsAndroid } from 'react-native';
import { callsByItself, sendsByItself } from './sms';

export type PermissionKey = 'mic' | 'location' | 'sms' | 'phone';
/** `blocked`: the phone will not ask again, only its settings can change it. */
export type Allowance = 'yes' | 'no' | 'blocked';

const from = ({ granted, canAskAgain }: { granted: boolean; canAskAgain: boolean }): Allowance => (granted ? 'yes' : canAskAgain ? 'no' : 'blocked');

const android = (name: 'android.permission.SEND_SMS' | 'android.permission.CALL_PHONE') => ({
  get: async (): Promise<Allowance> => ((await PermissionsAndroid.check(name)) ? 'yes' : 'no'),
  ask: async (): Promise<Allowance> => {
    const answer = await PermissionsAndroid.request(name);
    return answer === 'granted' ? 'yes' : answer === 'never_ask_again' ? 'blocked' : 'no';
  },
});

const all: Record<PermissionKey, { get: () => Promise<Allowance>; ask: () => Promise<Allowance> }> = {
  mic: { get: async () => from(await getRecordingPermissionsAsync()), ask: async () => from(await requestRecordingPermissionsAsync()) },
  location: {
    get: async () => from(await Location.getForegroundPermissionsAsync()),
    ask: async () => from(await Location.requestForegroundPermissionsAsync()),
  },
  sms: android('android.permission.SEND_SMS'),
  phone: android('android.permission.CALL_PHONE'),
};

/** Only an Android build with our own module can send and call by itself, so only there is it worth asking. */
export const permissionKeys: PermissionKey[] = ['mic', 'location', ...(sendsByItself ? (['sms'] as const) : []), ...(callsByItself ? (['phone'] as const) : [])];

export function usePermissions() {
  const [allowed, setAllowed] = useState<Record<PermissionKey, Allowance>>({ mic: 'no', location: 'no', sms: 'no', phone: 'no' });

  const look = useCallback(() => {
    permissionKeys.forEach((key) =>
      all[key].get().then(
        // Android calls a permission "blocked" only after asking, so an earlier "blocked" is kept.
        (now) => setAllowed((before) => (before[key] === now || (before[key] === 'blocked' && now === 'no') ? before : { ...before, [key]: now })),
        () => {},
      ),
    );
  }, []);
  useEffect(() => {
    look();
    // Coming back from the phone's settings.
    const listener = AppState.addEventListener('change', (state) => state === 'active' && look());
    return () => listener.remove();
  }, [look]);

  const ask = async (key: PermissionKey) => {
    if (allowed[key] === 'blocked') return Linking.openSettings();
    const asked = Date.now();
    const answer = await all[key].ask().catch((): Allowance => 'no');
    setAllowed((before) => ({ ...before, [key]: answer }));
    // Refused faster than anyone can read: Android showed no question, so the button would seem dead.
    if (answer === 'blocked' && Date.now() - asked < 500) return Linking.openSettings();
  };
  return { allowed, ask };
}
