// Dev only: stands in for the microphone level until Part 4. Three bursts with pauses, on a 5 s loop.
// A frame callback, not withTiming, so "remove animations" does not silence the fake microphone.
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';

const BURSTS = [
  [0.4, 1.4, 0.9], // start s, end s, peak
  [1.9, 2.5, 0.55],
  [3.0, 4.3, 1],
] as const;

export function useMockLevel() {
  const level = useSharedValue(0);
  useFrameCallback(({ timeSinceFirstFrame }) => {
    const s = (timeSinceFirstFrame / 1000) % 5;
    const burst = BURSTS.find(([from, to]) => s >= from && s < to);
    if (!burst) {
      level.set(0);
      return;
    }
    const [from, to, peak] = burst;
    level.set(peak * Math.sin((Math.PI * (s - from)) / (to - from)) * (0.85 + 0.15 * Math.sin(s * 25)));
  });
  return level;
}
