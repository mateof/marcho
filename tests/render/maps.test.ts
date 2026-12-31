import { readdirSync } from 'node:fs';
import { DataTexture, DirectionalLight } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CHASER_CALLS, KIND_WARNINGS } from '../../src/audio/kindSounds';
import { clipsOf } from '../../src/characters/cast';
import { LANGUAGES } from '../../src/i18n/languages';
import { PLACES } from '../../src/i18n/bubbles';
import { neighbourText } from '../../src/i18n/neighbours';
import { lookOf } from '../../src/render/maps';
import { KIND_LOOKS } from '../../src/render/roles';
import { WorldView } from '../../src/render/WorldView';
import { PLAYABLE_MAPS, rulesOf, UPCOMING_MAPS } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';
import { MAP_CHOICES } from '../../src/storage/profile';
import { type HazardKind, MAP_IDS } from '../../src/sim/types';
import { stubCanvas } from '../support/blankCanvas';

beforeEach(stubCanvas);
afterEach(() => vi.unstubAllGlobals());

const DRAWN_MAPS = [...PLAYABLE_MAPS, ...UPCOMING_MAPS];
const FOLDER = new URL('../../src/render/maps/', import.meta.url);

it('ships Porto Marchar and Redes', () => {
  expect(PLAYABLE_MAPS).toEqual(['porto', 'redes']);
  expect(MAP_CHOICES).toEqual(['random', 'porto', 'redes']);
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

it.each(DRAWN_MAPS)('only dresses the neighbours of %s with clips that their models have', (map) => {
  for (const [kind, guise] of Object.entries(lookOf(map).guises)) {
    const clips = Object.keys(clipsOf(guise.role));
    const look = Object.hasOwn(KIND_LOOKS, kind) ? { ...KIND_LOOKS[kind as HazardKind], ...guise } : guise;
    for (const name of [look.idle, look.warning, look.active, look.activeHigh]) if (name) expect(clips, kind).toContain(name);
  }
});

it.each(DRAWN_MAPS)('gives a sound and a text to every neighbour that %s dresses up', (map) => {
  for (const { role } of Object.values(lookOf(map).guises)) {
    expect({ ...KIND_WARNINGS, ...CHASER_CALLS }, role).toHaveProperty(role);
    for (const language of LANGUAGES) expect(neighbourText(role, language)?.name, role).toBeTruthy();
  }
});

it.each(DRAWN_MAPS)('names the four zones of %s in every language and never repeats one', (map) => {
  const places = lookOf(map).zones.map(({ place }) => place);
  expect(new Set(places).size).toBe(4);
  for (const language of LANGUAGES) for (const place of places) expect(PLACES[language][place], place).toBeTruthy();
});

it('keeps the four zones of Porto in their order, because the seed counts on it', () => {
  expect(lookOf('porto').zones.map(({ place }) => place)).toEqual(['corredoira', 'praia', 'peirao', 'praza']);
});

it.each(DRAWN_MAPS)('builds the world of %s from its own look', (map) => {
  const steps = WorldView.assemble({ level: generateLevel('easy', 3, 0, map), entrants: [{ role: 'maruxa' }], atlas: new DataTexture(), speech: null });
  let step = steps.next();
  while (!step.done) step = steps.next();
  const sun = step.value.scene.children.find((child) => child instanceof DirectionalLight)!;
  expect(sun.color.getHex()).toBe(lookOf(map).light.sun);
  step.value.dispose();
});
