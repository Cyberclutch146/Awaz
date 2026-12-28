// The picture (direction.md): welcome, intros and empty states. Never beside facts being read in a hurry.
// Painted by scripts/paint-scene.py at the repo root.
import { radius } from '@awaz/shared';
import { Image, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

const scenes = {
  light: require('../../assets/scene-day.webp'),
  dark: require('../../assets/scene-night.webp'),
};

/** `short` keeps the hill, the window and the disc and lets go of the upper sky. */
export function HillStill({ short }: { short?: boolean }) {
  const { scheme } = useTheme();
  // Decoration: no accessibility label, so a screen reader passes over it.
  return (
    <View style={{ width: '100%', aspectRatio: short ? 1200 / 720 : 1200 / 1350, borderRadius: radius.card, overflow: 'hidden', justifyContent: 'flex-end' }}>
      <Image source={scenes[scheme]} style={{ width: '100%', height: 'auto', aspectRatio: 1200 / 1350, marginBottom: short ? '-14%' : 0 }} />
    </View>
  );
}
