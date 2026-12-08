// The picture (direction.md): welcome, intros and empty states. Never beside facts being read in a hurry.
// Painted by scripts/paint-scene.py at the repo root.
import { radius } from '@awaz/shared';
import { Image } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

const scenes = {
  light: require('../../assets/scene-day.webp'),
  dark: require('../../assets/scene-night.webp'),
};

export function HillStill() {
  const { scheme } = useTheme();
  // Decoration: no accessibility label, so a screen reader passes over it.
  return <Image source={scenes[scheme]} style={{ width: '100%', height: 'auto', aspectRatio: 1200 / 1350, borderRadius: radius.card }} />;
}
