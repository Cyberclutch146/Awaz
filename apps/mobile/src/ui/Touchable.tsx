// Internal to src/ui. Every tappable primitive goes through this, so each gets the tremor guard.
import { motion, PRESS_HOLD_MS, pressesHeld, size } from '@awaz/shared';
import { useRef, useState, type ReactNode } from 'react';
import { Pressable, View, type AccessibilityRole, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';

const EASE = cubicBezier(...motion.easing);

type Props = {
  label: string;
  onPress: () => void;
  children: ReactNode;
  disabled?: boolean;
  selected?: boolean;
  /** For switches and choices, so a screen reader says "on", "off" or "ticked". */
  role?: AccessibilityRole;
  checked?: boolean;
  radius: number;
  /** Layout of the pressable surface: size, fill, border. */
  surface: ViewStyle;
  pressedSurface?: ViewStyle;
  ripple?: string;
  /** A key: stands `depth` above the page on a solid edge, and sinks onto it when pressed. */
  edge?: { depth: number; color: string };
  /** Placement in the parent. `down`: takes the height that is left, and never less than its own words need. */
  grow?: boolean | 'down';
  hug?: boolean;
};

export function Touchable(props: Props) {
  const { label, onPress, children, disabled, selected, role, checked, radius, surface, pressedSurface, ripple, edge, grow, hug } = props;
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const lastPress = useRef(0);

  const press = () => {
    const now = Date.now();
    if (pressesHeld(now) || now - lastPress.current < PRESS_HOLD_MS) return;
    lastPress.current = now;
    onPress();
  };

  // Only a stretched control fills its wrapper; a hugging one must keep its own height in a wrapping row.
  const fill = hug ? 0 : 1;
  const depth = edge?.depth ?? 0;

  return (
    <View
      style={{
        flexGrow: grow ? 1 : 0,
        flexBasis: grow === true ? 0 : 'auto',
        // In a column a growing control must still never be squeezed under its own height.
        minHeight: grow && typeof surface.minHeight === 'number' ? surface.minHeight + depth : undefined,
        alignSelf: hug ? 'flex-start' : 'stretch',
        borderRadius: radius,
        // A disabled key lies flat but keeps its place, so nothing moves when it wakes up.
        backgroundColor: disabled ? undefined : edge?.color,
        paddingBottom: depth,
      }}
    >
      <Animated.View
        style={{
          flexGrow: fill,
          borderRadius: radius,
          overflow: 'hidden',
          transform: [{ translateY: pressed ? depth : 0 }, { scale: pressed && !edge && !reduced ? 0.98 : 1 }],
          transitionProperty: 'transform',
          transitionDuration: reduced ? 0 : motion.press,
          transitionTimingFunction: EASE,
        }}
      >
        <Pressable
          accessibilityRole={role ?? 'button'}
          accessibilityLabel={label}
          accessibilityState={{ disabled: !!disabled, selected, checked }}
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
      </Animated.View>
    </View>
  );
}
