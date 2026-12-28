// Reads text aloud in the app's language, at the speed set in settings. Stops when the screen goes away.
import type { Locale } from '@awaz/shared';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';

const voices: Record<Locale, string> = { en: 'en-IN', bn: 'bn-IN', hi: 'hi-IN' };
const rates = { slow: 0.75, normal: 1, fast: 1.25 };

export function useSpeech() {
  const { locale } = useLocale();
  const { settings } = useApp();
  const [speaking, setSpeaking] = useState(false);
  const rate = rates[settings.rate];

  const speak = useCallback(
    (text: string) => {
      const end = () => setSpeaking(false);
      Speech.stop();
      setSpeaking(true);
      Speech.speak(text, { language: voices[locale], rate, onDone: end, onStopped: end, onError: end });
    },
    [locale, rate],
  );

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  return { speak, speaking, stop: Speech.stop };
}
