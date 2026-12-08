// Internal to src/ui. Every tappable primitive goes through this, so each gets the tremor guard.
import { motion, size } from '@awaz/shared';
import { useRef, useState, type ReactNode } from 'react';
import { Pressable, View, type AccessibilityState, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';

const SECOND_PRESS_MS = 600;
const EASE = cubicBezier(...motion.easing);

type Props = {
  label: string;
  onPress: () => void;
  children: ReactNode;
  disabled?: boolean;
  selected?: boolean;
  radius: number;
  /** Layout of the pressable surface: size, fill, border. */
  surface: ViewStyle;
  pressedSurface?: ViewStyle;
  ripple?: string;
  /** Placement in the parent. */
  grow?: boolean;
  hug?: boolean;
};

export function Touchable(props: Props) {
  const { label, onPress, children, disabled, selected, radius, surface, pressedSurface, ripple, grow, hug } = props;
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const lastPress = useRef(0);

  const press = () => {
    const now = Date.now();
    if (now - lastPress.current < SECOND_PRESS_MS) return;
    lastPress.current = now;
    onPress();
  };

  // Only a stretched control fills its wrapper; a hugging one must keep its own height in a wrapping row.
  const fill = hug ? 0 : 1;

  return (
    <Animated.View
      style={{
        flexGrow: grow ? 1 : 0,
        flexBasis: grow ? 0 : 'auto',
        alignSelf: hug ? 'flex-start' : 'stretch',
        opacity: disabled ? 0.4 : 1,
        transform: [{ scale: pressed && !reduced ? 0.98 : 1 }],
        transitionProperty: 'transform',
        transitionDuration: motion.press,
        transitionTimingFunction: EASE,
      }}
    >
      <View style={{ flexGrow: fill, borderRadius: radius, overflow: 'hidden' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled: !!disabled, selected } as AccessibilityState}
          disabled={disabled}
          onPress={press}
          onPressIn={() => setPressed(true)}
          onPressOut={() => setPressed(false)}
          android_ripple={{ color: ripple ?? colors.hairline, foreground: true }}
          style={[
            { flexGrow: fill, minHeight: size.touchMin, minWidth: size.touchMin, borderRadius: radius },
            { alignItems: 'center', justifyContent: 'center' },
            surface,
            pressed && pressedSurface,
          ]}
        >
          {children}
        </Pressable>
      </View>
    </Animated.View>
  );
}
