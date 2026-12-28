import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { useToneColor, type Tone } from './Text';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Decorative: the label next to it, or on its button, carries the meaning. */
export function Icon({ name, size = 24, tone = 'primary' }: { name: IconName; size?: 16 | 24 | 40; tone?: Tone }) {
  return (
    <MaterialCommunityIcons
      name={name}
      size={size}
      color={useToneColor(tone)}
      allowFontScaling={false}
      importantForAccessibility="no"
      accessibilityElementsHidden
    />
  );
}
