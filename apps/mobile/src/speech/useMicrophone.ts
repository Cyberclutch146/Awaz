// The microphone, cut into phrases. Nothing is written to disk and nothing leaves the phone.
import { Listener, RATE, resample } from '@awaz/shared';
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioStream } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';

export type MicState = 'off' | 'starting' | 'on' | 'refused' | 'broken';

type Options = {
  on: boolean;
  onPhrase: (samples: Float32Array, paused: boolean) => void;
  onPause?: (samples: Float32Array) => void;
  /** How long the person may be silent within a phrase. */
  pauseMs?: number;
};

export function useMicrophone({ on: wanted, onPhrase, onPause, pauseMs }: Options) {
  // Behind another app the microphone is off, whatever the screen wants.
  const [front, setFront] = useState(true);
  useEffect(() => {
    const change = AppState.addEventListener('change', (state) => setFront(state !== 'background'));
    return () => change.remove();
  }, []);
  const on = wanted && front;
  const level = useSharedValue(0);
  const [state, setState] = useState<MicState>('off');
  const handlers = useRef({ onPhrase, onPause });
  useEffect(() => {
    handlers.current = { onPhrase, onPause };
  });
  const listener = useRef<Listener | null>(null);
  useEffect(() => {
    listener.current = new Listener({
      onLevel: (v) => level.set(withTiming(v, { duration: 90 })),
      onPhrase: (samples, paused) => handlers.current.onPhrase(samples, paused),
      onPause: (samples) => handlers.current.onPause?.(samples),
    }, pauseMs);
  }, [level, pauseMs]);
  // 16 kHz is all speech needs. A phone that cannot do that says so with each buffer.
  const { stream } = useAudioStream({
    sampleRate: RATE,
    channels: 1,
    encoding: 'float32',
    onBuffer: ({ data, sampleRate, channels }) => {
      let samples = new Float32Array(data);
      if (channels > 1) samples = samples.filter((_, i) => i % channels === 0);
      listener.current?.push(resample(samples, sampleRate));
    },
  });

  useEffect(() => {
    if (!on) return;
    let gone = false;
    const start = async () => {
      setState('starting');
      try {
        const now = await getRecordingPermissionsAsync();
        const { granted } = now.granted ? now : await requestRecordingPermissionsAsync();
        if (gone) return;
        if (!granted) return setState('refused');
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        if (gone) return;
        listener.current?.reset();
        await stream.start();
        if (gone) stream.stop();
        else setState('on');
      } catch {
        if (!gone) setState('broken');
      }
    };
    start();
    return () => {
      gone = true;
      stream.stop();
      listener.current?.reset();
      level.set(0);
      setState('off');
    };
  }, [on, stream, level]);

  return { level, state, /** Ends the phrase now. False when nothing was said. */ finish: () => listener.current?.finish() ?? false };
}
