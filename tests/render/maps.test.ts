import { readdirSync } from 'node:fs';
import { DataTexture, DirectionalLight } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LANGUAGES } from '../../src/i18n/languages';
import { PLACES } from '../../src/i18n/bubbles';
import { lookOf } from '../../src/render/maps';
import { WorldView } from '../../src/render/WorldView';
import { PLAYABLE_MAPS } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';
import { MAP_IDS } from '../../src/sim/types';
import { stubCanvas } from '../support/blankCanvas';

beforeEach(stubCanvas);
afterEach(() => vi.unstubAllGlobals());

const FOLDER = new URL('../../src/render/maps/', import.meta.url);

it('ships only Porto Marchar for now', () => {
  expect(PLAYABLE_MAPS).toEqual(['porto']);
});

it('has a folder with the look of every map that can be played, and of no other', () => {
  const folders = readdirSync(FOLDER, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  expect(folders.map(({ name }) => name).sort()).toEqual([...PLAYABLE_MAPS].sort());
  for (const map of MAP_IDS.filter((id) => !PLAYABLE_MAPS.includes(id))) expect(() => lookOf(map), map).toThrow(map);
});

it.each(PLAYABLE_MAPS)('names the four zones of %s in every language and never repeats one', (map) => {
  const places = lookOf(map).zones.map(({ place }) => place);
  expect(new Set(places).size).toBe(4);
  for (const language of LANGUAGES) for (const place of places) expect(PLACES[language][place], place).toBeTruthy();
});

it('keeps the four zones of Porto in their order, because the seed counts on it', () => {
  expect(lookOf('porto').zones.map(({ place }) => place)).toEqual(['corredoira', 'praia', 'peirao', 'praza']);
});

it.each(PLAYABLE_MAPS)('builds the world of %s from its own look', (map) => {
  const steps = WorldView.assemble({ level: generateLevel('easy', 3, 0, map), entrants: [{ role: 'maruxa' }], atlas: new DataTexture(), speech: null });
  let step = steps.next();
  while (!step.done) step = steps.next();
  const sun = step.value.scene.children.find((child) => child instanceof DirectionalLight)!;
  expect(sun.color.getHex()).toBe(lookOf(map).light.sun);
  step.value.dispose();
});
