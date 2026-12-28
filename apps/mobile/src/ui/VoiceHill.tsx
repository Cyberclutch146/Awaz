// The voice hill (direction.md): seven contour lines, one disc, one window. Also the microphone meter.
import { motion } from '@awaz/shared';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export type HillState = 'idle' | 'listening' | 'understood' | 'unsure';

const LINES = 7;
const POINTS = 48;
const BACK = 0.35; // flat y of the back and front lines, as a share of the height
const FRONT = 0.92;
// Big enough to be read as a lit window from arm's length.
const WINDOW_W = 36;
const WINDOW_H = 46;
const easing = Easing.bezier(...motion.easing);

// Line 0 is the front. Level 0 gives a flat rule.
function lineY(i: number, x: number, h: number, level: number, t: number) {
  'worklet';
  const flat = h * (FRONT - (i * (FRONT - BACK)) / (LINES - 1));
  const wave = 0.6 + 0.4 * Math.sin(2 * Math.PI * (1.5 * x + i * 0.37 + 0.15 * t));
  return flat - h * 0.45 * (1 - 0.12 * i) * level * Math.sin(Math.PI * x) ** 2 * wave;
}

type Motion = { amount: SharedValue<number>; time: SharedValue<number> };

function Line({ i, w, h, amount, time }: { i: number; w: number; h: number } & Motion) {
  const { colors } = useTheme();
  const animatedProps = useAnimatedProps(() => {
    // Closed outside the view, so the fill hides what is behind without drawing side edges.
    let d = `M-4 ${h + 4}L-4 ${lineY(i, 0, h, 0, 0)}`;
    for (let p = 0; p < POINTS; p++) {
      const x = p / (POINTS - 1);
      d += `L${x * w} ${lineY(i, x, h, amount.get(), time.get())}`;
    }
    return { d: `${d}L${w + 4} ${lineY(i, 1, h, 0, 0)}L${w + 4} ${h + 4}` };
  });
  return (
    <AnimatedPath
      animatedProps={animatedProps}
      fill={colors.bg}
      stroke={colors.text}
      strokeWidth={2}
      strokeOpacity={0.9 - (i * 0.65) / (LINES - 1)}
    />
  );
}

// One layer per disc colour, so a state change is a cross-fade.
function Disc({ on, color, cx, r, cy }: { on: boolean; color: string; cx: number; r: number; cy: SharedValue<number> }) {
  const opacity = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    opacity.set(withTiming(on ? 1 : 0, { duration: motion.state, easing }));
  }, [on, opacity]);
  const animatedProps = useAnimatedProps(() => ({ cy: cy.get(), opacity: opacity.get() }));
  return <AnimatedCircle animatedProps={animatedProps} cx={cx} r={r} fill={color} />;
}

function Scene({ w, h, state, windowLit, amount, time }: { w: number; h: number; state: HillState; windowLit: boolean } & Motion) {
  const { colors } = useTheme();
  const r = w * 0.11;
  // The disc rides the front line, so its lower third stays hidden however loud the voice is.
  const cy = useDerivedValue(() => lineY(0, 0.68, h, amount.get(), time.get()) - r / 3);
  const windowProps = useAnimatedProps(() => {
    const left = w * 0.3 - WINDOW_W / 2;
    const bottom = lineY(0, 0.3, h, amount.get(), time.get());
    const top = bottom - WINDOW_H;
    return {
      d: `M${left} ${top}h${WINDOW_W}v${WINDOW_H}h${-WINDOW_W}ZM${left + WINDOW_W / 2} ${top}v${WINDOW_H}M${left} ${top + WINDOW_H / 2}h${WINDOW_W}`,
    };
  });
  const disc = { cx: w * 0.68, r, cy };
  const fill = { idle: colors.hairline, listening: colors.info, understood: colors.ok, unsure: colors.warn };

  return (
    <Svg width={w} height={h}>
      {[6, 5, 4, 3, 2, 1].map((i) => (
        <Line key={i} i={i} w={w} h={h} amount={amount} time={time} />
      ))}
      <Disc {...disc} on color={colors.bg} />
      {(Object.keys(fill) as HillState[]).map((s) => (
        <Disc key={s} {...disc} on={state === s} color={fill[s]} />
      ))}
      <Line i={0} w={w} h={h} amount={amount} time={time} />
      <AnimatedPath animatedProps={windowProps} fill={windowLit ? colors.lamp : colors.surface} stroke={windowLit ? colors.onLamp : colors.text} strokeWidth={3} />
    </Svg>
  );
}

export function VoiceHill({
  level,
  state,
  windowLit,
  height,
}: {
  level: SharedValue<number>;
  state: HillState;
  windowLit: boolean;
  height: number;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const live = state === 'listening';

  // Settling to 0 is what turns the ridge into ruled lines.
  const gain = useSharedValue(live ? 1 : 0);
  const time = useSharedValue(0);
  const frame = useFrameCallback(({ timeSincePreviousFrame }) => {
    time.set(time.get() + (timeSincePreviousFrame ?? 0) / 1000);
  }, false);
  useEffect(() => {
    gain.set(withTiming(live ? 1 : 0, { duration: motion.settle, easing }));
    frame.setActive(live && !reduced);
  }, [live, reduced, gain, frame]);

  const heard = useDerivedValue(() => level.get() * gain.get());
  const amount = useDerivedValue(() => (reduced ? 0 : heard.get()));
  const bar = useAnimatedStyle(() => ({ width: `${heard.get() * 100}%` }));

  return (
    // Decoration to a screen reader: the screen says the state in words.
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <View style={{ height }}>
        {width > 0 && <Scene w={width} h={height} state={state} windowLit={windowLit} amount={amount} time={time} />}
      </View>
      {reduced && (
        <View style={{ height: 8, backgroundColor: colors.hairline }}>
          <Animated.View style={[{ height: 8, backgroundColor: colors.text }, bar]} />
        </View>
      )}
    </View>
  );
}
