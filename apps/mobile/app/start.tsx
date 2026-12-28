// Where the widget and the quick settings tile lead: straight to listening. Nothing is sent before the person confirms.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import AwazNative from '../modules/awaz-native';
import { useApp, useVoiceReady } from '../src/state/AppState';

export default function Start() {
  const router = useRouter();
  const { key } = useLocalSearchParams<{ key?: string }>();
  const { start } = useApp();
  const voice = useVoiceReady();
  useEffect(() => {
    // Any web page can open an awaz:// link. Only the widget and the tile know the key, so only they start an SOS.
    const ours = !!key && key === AwazNative?.startKey();
    router.replace('/');
    if (!ours) return;
    start(!voice, false); // Does nothing while an incident is running: then this leads back to it.
    router.push('/sos');
    // Once, for one press.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
