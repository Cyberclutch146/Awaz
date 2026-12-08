// Values come from docs/design/direction.md; change both together. Contrast is enforced by tokens.test.ts.
const light = {
  bg: '#FAFAFA',
  surface: '#FFFFFF',
  raised: '#F1F1F2',
  hairline: '#1717171A',
  text: '#171717',
  textSecondary: '#4A4A4A',
  textMuted: '#6B6B6B',
  action: '#171717',
  onAction: '#FFFFFF',
  sos: '#C8102E',
  sosPressed: '#A50D26',
  onSos: '#FFFFFF',
  ok: '#147F3C',
  warn: '#B35208',
  info: '#1D4ED8',
};

const dark: typeof light = {
  bg: '#141415',
  surface: '#18181A',
  raised: '#232325',
  hairline: '#EDEDED1A',
  text: '#EDEDED',
  textSecondary: '#B4B4B8',
  textMuted: '#8E8E94',
  action: '#EDEDED',
  onAction: '#141415',
  sos: '#C8102E',
  sosPressed: '#A50D26',
  onSos: '#FFFFFF',
  ok: '#4CC38A',
  warn: '#F2A93B',
  info: '#8AB4FF',
};

export const color = { light, dark };
export type Theme = keyof typeof color;

export const space = { 4: 4, 8: 8, 12: 12, 16: 16, 20: 20, 24: 24, 32: 32, 40: 40, 48: 48, 64: 64, 96: 96 } as const;

export const radius = { control: 12, card: 16, sheet: 28 } as const;

export const size = {
  touchMin: 48,
  actionEmergency: 96,
  action: 64,
  replyTile: 88,
  gridTile: 104,
  edge: 20,
} as const;

export const type = {
  display: { size: 40, lineHeight: 48 },
  headline: { size: 28, lineHeight: 36 },
  title: { size: 22, lineHeight: 28 },
  bodyLarge: { size: 18, lineHeight: 26 },
  body: { size: 16, lineHeight: 24 },
  caption: { size: 14, lineHeight: 20 },
} as const;

export const motion = { press: 120, state: 300, settle: 400, easing: [0.22, 1, 0.36, 1] } as const;
