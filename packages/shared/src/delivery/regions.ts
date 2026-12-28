// How the emergency services can be reached, state by state, and how sure we are of it. Checked by hand: see docs/regions.md.
export type Certainty = 'confirmed' | 'reported' | 'unknown';
export type TextLine = {
  /** Null when nobody has published one. */
  number: string | null;
  /** `confirmed`: the state's own service says so. `reported`: said by the national portal or the press only. */
  certainty: Certainty;
  source: string;
  checked: string;
};

const CHECKED = '2026-12-28';
const national = { number: '112', certainty: 'reported', source: 'https://112.gov.in/resources', checked: CHECKED } as const;

/** West Bengal first, then its neighbours, then Uttar Pradesh, whose number is the only one of its own. */
export const regions = {
  WB: national,
  AS: { ...national, certainty: 'unknown' },
  BR: { number: '112', certainty: 'confirmed', source: 'https://br.erss.in/', checked: CHECKED },
  JH: { ...national, certainty: 'unknown' },
  OD: { number: '112', certainty: 'reported', source: 'https://police.odisha.gov.in/en/sun/homepage/police-initiative', checked: CHECKED },
  SK: { ...national, certainty: 'unknown' },
  UP: { number: '7233000100', certainty: 'confirmed', source: 'UP-112 leaflet, 2024', checked: CHECKED },
  other: { number: null, certainty: 'unknown', source: '', checked: CHECKED },
} as const satisfies Record<string, TextLine>;
export type RegionId = keyof typeof regions;
export const regionIds = Object.keys(regions) as RegionId[];

/** Emergency lines that look like ordinary mobile numbers. UP-112 takes SMS on the first and WhatsApp on the second. */
export const LONG_EMERGENCY = ['+917233000100', '+917570000100'] as const;

/**
 * The number to put into the phone's own dialer or messages. The person presses the last button themselves; Awaz never
 * sends or calls there. `real` is true only in a production release. Every other build gets its simulated number.
 */
export function emergencyNumber(way: 'call' | 'text', region: RegionId, real: boolean, simulated: string | null): string | null {
  if (!real) return simulated;
  if (way === 'call') return '112';
  const line: TextLine = regions[region];
  return line.certainty === 'confirmed' ? line.number : null;
}
