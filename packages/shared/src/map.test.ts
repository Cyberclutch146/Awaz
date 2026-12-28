import { expect, test } from 'vitest';
import { mapService } from './map';

test('OpenStreetMap when nothing is set, none when switched off', () => {
  expect(mapService()?.origin).toBe('https://tile.openstreetmap.org');
  expect(mapService('off')).toBeNull();
});

test.each([
  ['https://maps.example.com/v1/{z}/{x}/{y}{r}.png?key=abc', 'https://maps.example.com'],
  ['https://{s}.tiles.example.com/{z}/{x}/{y}.png', 'https://*.tiles.example.com'],
  ['https://maps.example.com:8443/{z}/{x}/{y}.png', 'https://maps.example.com:8443'],
])('%s is allowed as %s and nothing wider', (tiles, origin) => {
  expect(mapService(tiles, 'Example', '18')).toMatchObject({ tiles, origin, zoom: 18 });
});

test.each([
  'http://maps.example.com/{z}/{x}/{y}.png',
  'https://maps.example.com/tiles.png',
  'https://{s}example.com/{z}/{x}/{y}.png',
  "https://a.example.com; script-src */{z}/{x}/{y}",
  'https://{s}/{z}/{x}/{y}.png',
])('refuses %s', (tiles) => {
  expect(() => mapService(tiles, 'Example')).toThrow(/MAP_TILES/);
});

test('says whose map it is, as text', () => {
  const tiles = 'https://maps.example.com/{z}/{x}/{y}.png';
  expect(() => mapService(tiles)).toThrow(/CREDIT/);
  expect(() => mapService(tiles, 'x', '40')).toThrow(/ZOOM/);
  expect(mapService(tiles, '<img src=x>')?.credit).toBe('&#60;img src=x&#62;');
});
