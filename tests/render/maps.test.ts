import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { lookOf } from '../../src/render/maps';
import { PLAYABLE_MAPS, rulesOf, UPCOMING_MAPS } from '../../src/sim/maps';
import { MAP_IDS } from '../../src/sim/types';
import { MAP_CHOICES } from '../../src/storage/profile';

const DRAWN_MAPS = [...PLAYABLE_MAPS, ...UPCOMING_MAPS];
const FOLDER = new URL('../../src/render/maps/', import.meta.url);

it('ships Porto Marchar and Redes', () => {
  expect(PLAYABLE_MAPS).toEqual(expect.arrayContaining(['porto', 'redes']));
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
