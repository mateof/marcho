import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { lookOf } from '../../src/render/maps';
import { PLAYABLE_MAPS, rulesOf, UPCOMING_MAPS } from '../../src/sim/maps';
import { TOWER_ZONE } from '../../src/sim/maps/coruna';
import { PARK_ZONE } from '../../src/sim/maps/santiago';
import { HILL_ZONE } from '../../src/sim/maps/vigo';
import { MAP_IDS } from '../../src/sim/types';
import { MAP_CHOICES } from '../../src/storage/profile';

const DRAWN_MAPS = [...PLAYABLE_MAPS, ...UPCOMING_MAPS];
const FOLDER = new URL('../../src/render/maps/', import.meta.url);

it('ships Porto Marchar, Redes, A Coruña, Vigo and Santiago', () => {
  expect(PLAYABLE_MAPS).toEqual(expect.arrayContaining(['porto', 'redes', 'coruna', 'vigo', 'santiago']));
  expect(MAP_CHOICES).toEqual(['random', ...PLAYABLE_MAPS]);
});

it('has a folder with the look of every map that can be played or is on its way, and of no other', () => {
  const folders = readdirSync(FOLDER, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  expect(folders.map(({ name }) => name).sort()).toEqual([...DRAWN_MAPS].sort());
  for (const map of MAP_IDS.filter((id) => !DRAWN_MAPS.includes(id))) expect(() => lookOf(map), map).toThrow(map);
});

it('keeps the maps that are on their way out of the game, although the tools can open them', () => {
  expect(UPCOMING_MAPS).toEqual([]);
  for (const map of UPCOMING_MAPS) {
    expect(PLAYABLE_MAPS).not.toContain(map);
    expect(MAP_CHOICES).not.toContain(map);
    expect(rulesOf(map).cast.chasers.length).toBeGreaterThan(0);
  }
});

it('keeps the four zones of Porto in their order, because the seed counts on it', () => {
  expect(lookOf('porto').zones.map(({ place }) => place)).toEqual(['corredoira', 'praia', 'peirao', 'praza']);
});

it('raises the hill of A Coruña in the zone of its tower', () => {
  expect(rulesOf('coruna').relief?.zone).toBe(TOWER_ZONE);
  expect(lookOf('coruna').zones.map(({ place }) => place)).toEqual(['marina', 'cidadevella', 'torre', 'paseo']);
  expect(lookOf('coruna').zones[TOWER_ZONE].place).toBe('torre');
});

it('raises the steepest hills of all in O Monte of Vigo', () => {
  expect(lookOf('vigo').zones.map(({ place }) => place)).toEqual(['berbes', 'ensanche', 'porto', 'monte']);
  expect(lookOf('vigo').zones[HILL_ZONE].place).toBe('monte');
  expect(rulesOf('vigo').relief?.zone).toBe(HILL_ZONE);
  const tops = PLAYABLE_MAPS.map((map) => rulesOf(map).relief?.top ?? 0);
  expect(rulesOf('vigo').relief?.top).toBe(Math.max(...tops));
});

it('raises the park of Santiago, and only Santiago asks for rain', () => {
  expect(lookOf('santiago').zones.map(({ place }) => place)).toEqual(['soportais', 'prazagrande', 'mercado', 'alameda']);
  expect(lookOf('santiago').zones[PARK_ZONE].place).toBe('alameda');
  expect(rulesOf('santiago').relief?.zone).toBe(PARK_ZONE);
  expect(DRAWN_MAPS.filter((map) => lookOf(map).rain)).toEqual(['santiago']);
});
