// Which map service the web pages use. A setting of the build, because each service has its own terms and price (D70).
// The page's security rule is made from the same setting, so the two cannot disagree. No imports: next.config.ts reads it.
export type MapService = { tiles: string; zoom: number; credit: string; /** For the page's security rule. */ origin: string };

const plain = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Null when the operator wants no map. Throws on an address that would not work, so that the build stops. */
export function mapService(tiles = '', credit = '', zoom = ''): MapService | null {
  if (tiles === 'off') return null;
  if (!tiles) {
    return {
      tiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      zoom: 19,
      credit: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      origin: 'https://tile.openstreetmap.org',
    };
  }
  // The host may only begin with a changing part, or the security rule could not name it.
  const origin = /^https:\/\/(?:\{s\}\.)?[a-z0-9.-]+\.[a-z]+(?::\d+)?(?=\/)/i.exec(tiles)?.[0];
  if (!origin || !['{z}', '{x}', '{y}'].every((part) => tiles.includes(part))) {
    throw new Error('NEXT_PUBLIC_MAP_TILES must be https://host/... with {z}, {x} and {y} in it, or "off"');
  }
  if (!credit) throw new Error('NEXT_PUBLIC_MAP_CREDIT must say whose map it is: every map service asks for that');
  const depth = Number(zoom || 19);
  if (!Number.isInteger(depth) || depth < 10 || depth > 22) throw new Error('NEXT_PUBLIC_MAP_ZOOM must be from 10 to 22');
  return { tiles, zoom: depth, credit: plain(credit), origin: origin.replace('{s}', '*') };
}
