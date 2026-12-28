// Values come from docs/design/direction.md; change both together. Contrast is enforced by tokens.test.ts.
// Light is the painted hill by day (hill green, window yellow); dark is the same hill at night.
const light = {
  bg: '#E9EFEC',
  surface: '#FFFFFF',
  raised: '#D9E3DE',
  hairline: '#10231C24',
  /** The edge of anything that can be pressed or typed in. */
  border: '#5F7469',
  text: '#10231C',
  textSecondary: '#3B4F47',
  textMuted: '#4E6259',
  action: '#1B4637',
  actionEdge: '#0A2018',
  onAction: '#FFFFFF',
  sos: '#CE1B35',
  sosPressed: '#A81229',
  sosEdge: '#7A0A1B',
  onSos: '#FFFFFF',
  /** The lit window: what was heard, chosen or needs a look. Always under `onLamp`, never as text. */
  lamp: '#FFC247',
  onLamp: '#10231C',
  /** The sign plate that carries the message. The same in both themes. */
  sign: '#1B4637',
  onSign: '#FFFFFF',
  ok: '#0E6B37',
  warn: '#964300',
  info: '#1D4ED8',
};

const dark: typeof light = {
  bg: '#0B1322',
  surface: '#152037',
  raised: '#1F2D49',
  hairline: '#EEF2F824',
  border: '#7888A6',
  text: '#EEF2F8',
  textSecondary: '#BAC5D8',
  textMuted: '#9AA7BF',
  action: '#EEF2F8',
  actionEdge: '#8E9BB3',
  onAction: '#0B1322',
  sos: '#D9203B',
  sosPressed: '#A81229',
  sosEdge: '#7A0A1B',
  onSos: '#FFFFFF',
  lamp: '#FFC247',
  onLamp: '#10231C',
  sign: '#1B4637',
  onSign: '#FFFFFF',
  ok: '#55CB93',
  warn: '#FFA264',
  info: '#8AB4FF',
};

export const color = { light, dark };
export type Theme = keyof typeof color;

export const space = { 4: 4, 8: 8, 12: 12, 16: 16, 20: 20, 24: 24, 32: 32, 40: 40, 48: 48, 64: 64, 96: 96 } as const;

export const radius = { control: 12, card: 16, sheet: 28 } as const;

/** How far a key stands up from the page: its solid lower edge, which closes when pressed. */
export const edge = { key: 4, slab: 8 } as const;

export const size = {
  touchMin: 48,
  actionEmergency: 116,
  action: 64,
  replyTile: 116,
  gridTile: 116,
  edge: 20,
} as const;

export const type = {
  sos: { size: 72, lineHeight: 80 },
  display: { size: 40, lineHeight: 48 },
  message: { size: 32, lineHeight: 40 },
  headline: { size: 28, lineHeight: 36 },
  title: { size: 22, lineHeight: 28 },
  bodyLarge: { size: 18, lineHeight: 26 },
  body: { size: 16, lineHeight: 24 },
  caption: { size: 14, lineHeight: 20 },
} as const;

export const motion = { press: 120, state: 300, settle: 400, easing: [0.22, 1, 0.36, 1] } as const;
