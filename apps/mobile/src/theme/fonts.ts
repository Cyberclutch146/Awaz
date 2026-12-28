import type { Locale } from '@awaz/shared';
import { AtkinsonHyperlegibleMono_400Regular } from '@expo-google-fonts/atkinson-hyperlegible-mono/400Regular';
import { AtkinsonHyperlegibleMono_500Medium } from '@expo-google-fonts/atkinson-hyperlegible-mono/500Medium';
import { AtkinsonHyperlegibleNext_400Regular } from '@expo-google-fonts/atkinson-hyperlegible-next/400Regular';
import { AtkinsonHyperlegibleNext_500Medium } from '@expo-google-fonts/atkinson-hyperlegible-next/500Medium';
import { AtkinsonHyperlegibleNext_600SemiBold } from '@expo-google-fonts/atkinson-hyperlegible-next/600SemiBold';
import { NotoSansBengali_400Regular } from '@expo-google-fonts/noto-sans-bengali/400Regular';
import { NotoSansBengali_500Medium } from '@expo-google-fonts/noto-sans-bengali/500Medium';
import { NotoSansBengali_600SemiBold } from '@expo-google-fonts/noto-sans-bengali/600SemiBold';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { NotoSansDevanagari_500Medium } from '@expo-google-fonts/noto-sans-devanagari/500Medium';
import { NotoSansDevanagari_600SemiBold } from '@expo-google-fonts/noto-sans-devanagari/600SemiBold';
import { AtkinsonHyperlegibleMono_700Bold } from '@expo-google-fonts/atkinson-hyperlegible-mono/700Bold';
import { AtkinsonHyperlegibleNext_700Bold } from '@expo-google-fonts/atkinson-hyperlegible-next/700Bold';
import { NotoSansBengali_700Bold } from '@expo-google-fonts/noto-sans-bengali/700Bold';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

const bengali = { NotoSansBengali_400Regular, NotoSansBengali_500Medium, NotoSansBengali_600SemiBold, NotoSansBengali_700Bold };
const devanagari = { NotoSansDevanagari_400Regular, NotoSansDevanagari_500Medium, NotoSansDevanagari_600SemiBold, NotoSansDevanagari_700Bold };

/** What the first screen needs in this language. The other scripts load behind it, so they do not hold up SOS. */
export const firstFonts = (locale: Locale) => ({
  AtkinsonHyperlegibleMono_400Regular,
  AtkinsonHyperlegibleMono_500Medium,
  AtkinsonHyperlegibleMono_700Bold,
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_500Medium,
  AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_700Bold,
  ...MaterialCommunityIcons.font,
  ...(locale === 'bn' ? bengali : locale === 'hi' ? devanagari : {}),
});
export const otherFonts = { ...bengali, ...devanagari };

export type Weight = 400 | 500 | 600 | 700;

export const families: Record<'latin' | 'bengali' | 'devanagari' | 'mono', Record<Weight, string>> = {
  latin: { 400: 'AtkinsonHyperlegibleNext_400Regular', 500: 'AtkinsonHyperlegibleNext_500Medium', 600: 'AtkinsonHyperlegibleNext_600SemiBold', 700: 'AtkinsonHyperlegibleNext_700Bold' },
  bengali: { 400: 'NotoSansBengali_400Regular', 500: 'NotoSansBengali_500Medium', 600: 'NotoSansBengali_600SemiBold', 700: 'NotoSansBengali_700Bold' },
  devanagari: { 400: 'NotoSansDevanagari_400Regular', 500: 'NotoSansDevanagari_500Medium', 600: 'NotoSansDevanagari_600SemiBold', 700: 'NotoSansDevanagari_700Bold' },
  mono: { 400: 'AtkinsonHyperlegibleMono_400Regular', 500: 'AtkinsonHyperlegibleMono_500Medium', 600: 'AtkinsonHyperlegibleMono_500Medium', 700: 'AtkinsonHyperlegibleMono_700Bold' },
};
