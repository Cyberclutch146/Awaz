import { locales, type as scale } from '@awaz/shared';
import { Text as NativeText, type TextProps } from 'react-native';
import { families, type Weight } from '../theme/fonts';
import { useLocale } from '../theme/LocaleProvider';
import { useTheme } from '../theme/ThemeProvider';

export type Tone = 'primary' | 'secondary' | 'muted' | 'onAction' | 'onSos' | 'onSign' | 'onLamp' | 'lamp' | 'ok' | 'warn' | 'info';

export function useToneColor(tone: Tone) {
  const { colors } = useTheme();
  const names = { primary: 'text', secondary: 'textSecondary', muted: 'textMuted' } as const;
  return colors[tone in names ? names[tone as keyof typeof names] : (tone as Exclude<Tone, keyof typeof names>)];
}

/**
 * Text follows the phone's setting up to double. What is large already stops at 48, about three times ordinary text:
 * beyond that "Listening" and "emergency" are wider than a small phone and break in the middle (D74).
 */
const LARGEST = 48;
const most = (size: number) => Math.min(2, Math.max(1, LARGEST / size));

type Props = Omit<TextProps, 'style' | 'role'> & {
  role?: keyof typeof scale;
  tone?: Tone;
  weight?: Weight;
  mono?: boolean;
  align?: 'center';
};

export function Text({ role = 'bodyLarge', tone = 'primary', weight = 400, mono, align, ...props }: Props) {
  const { locale } = useLocale();
  const { fontKey, lineHeightScale } = locales[locale];
  const color = useToneColor(tone);

  return (
    <NativeText
      maxFontSizeMultiplier={most(scale[role].size)}
      // Android's default line breaker can drop the last word of Hindi at large text sizes (review M2).
      textBreakStrategy="simple"
      {...props}
      style={{
        color,
        flexShrink: 1,
        // Do not remove: with a lineHeight, Android under-measures Noto Sans Bengali by under 1px
        // and silently drops the last word ("আমি একা" showed as "আমি").
        paddingHorizontal: 1,
        textAlign: align,
        fontFamily: families[mono ? 'mono' : fontKey][weight],
        fontSize: scale[role].size,
        lineHeight: Math.round(scale[role].lineHeight * lineHeightScale),
        fontVariant: mono ? ['tabular-nums'] : undefined,
      }}
    />
  );
}
