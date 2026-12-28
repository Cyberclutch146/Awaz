// Plays a recording back to the person who made it, then deletes it.
import { RATE } from '@awaz/shared';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { File, Paths } from 'expo-file-system';

/** 16-bit mono WAV. */
export function wav(samples: Float32Array): Uint8Array {
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  out.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, RATE, true);
  out.setUint32(28, RATE * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  text(36, 'data');
  out.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true));
  return new Uint8Array(out.buffer);
}

let stop: (() => void) | null = null;

export async function play(samples: Float32Array) {
  stop?.();
  const file = new File(Paths.cache, 'last-take.wav');
  const clean = () => {
    stop = null;
    if (file.exists) file.delete();
  };
  try {
    if (file.exists) file.delete();
    file.create();
    file.write(wav(samples));
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    const player = createAudioPlayer(file.uri);
    stop = () => {
      player.remove();
      clean();
    };
    player.addListener('playbackStatusUpdate', (s) => s.didJustFinish && stop?.());
    player.play();
  } catch {
    clean();
  }
}
export const stopPlaying = () => stop?.();
