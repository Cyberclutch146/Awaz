import { color, pictures, type Paint, type PictureId, type Shape } from '@awaz/shared';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

type Props = { name: PictureId; size?: number; on?: 'surface' | 'lamp' | 'sign' };

/** Decorative: the label beside it carries the meaning. */
export function Pictogram({ name, size = 48, on = 'surface' }: Props) {
  const { colors } = useTheme();
  const night = color.light.text;
  const paint: Record<Paint, string> = {
    surface: { ink: colors.text, spot: colors.lamp, ground: colors.surface, night },
    lamp: { ink: colors.onLamp, spot: colors.onSos, ground: colors.lamp, night },
    sign: { ink: colors.onSign, spot: colors.lamp, ground: colors.sign, night },
  }[on];
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" importantForAccessibility="no" accessibilityElementsHidden>
      {(pictures[name] as Shape[]).map((shape, i) => {
        const look = {
          fill: shape.fill ? paint[shape.fill] : 'none',
          stroke: shape.stroke ? paint[shape.stroke] : 'none',
          strokeWidth: shape.width,
          strokeLinecap: 'round' as const,
          strokeLinejoin: 'round' as const,
        };
        if ('d' in shape) return <Path key={i} d={shape.d} {...look} />;
        const [cx, cy, r] = shape.circle;
        return <Circle key={i} cx={cx} cy={cy} r={r} {...look} />;
      })}
    </Svg>
  );
}
