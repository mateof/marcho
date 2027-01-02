import { existsSync } from 'node:fs';
import { type BufferGeometry, DataTexture, DirectionalLight, InstancedMesh, type Material } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CHASER_CALLS, KIND_WARNINGS } from '../../src/audio/kindSounds';
import { clipsOf } from '../../src/characters/cast';
import { PLACES } from '../../src/i18n/bubbles';
import { LANGUAGES } from '../../src/i18n/languages';
import { mapText } from '../../src/i18n/maps';
import { neighbourText } from '../../src/i18n/neighbours';
import { ShapeBuilder } from '../../src/render/core/ShapeBuilder';
import { lookOf } from '../../src/render/maps';
import { LAND_LEVEL } from '../../src/render/maze/coast';
import { groundOf } from '../../src/render/maze/ground';
import { buildLandmarks } from '../../src/render/maze/landmarks';
import { layTown } from '../../src/render/maze/town';
import { PLAIN_SHAPES, TownView, variantsOf } from '../../src/render/maze/TownView';
import { KIND_LOOKS } from '../../src/render/roles';
import { WorldView } from '../../src/render/WorldView';
import { PLAYABLE_MAPS, UPCOMING_MAPS } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';
import type { HazardKind } from '../../src/sim/types';
import { roundOf } from '../../tools/balance/rounds';
import { stubCanvas } from '../support/blankCanvas';

beforeEach(stubCanvas);
afterEach(() => vi.unstubAllGlobals());

const DRAWN_MAPS = [...PLAYABLE_MAPS, ...UPCOMING_MAPS];
const FOLDER = new URL('../../src/render/maps/', import.meta.url);
const HOUSE_BUDGET = 150;
const PLAIN_HOUSE_BUDGET = 30;
const LANDMARK_BUDGET = 1000;
const FAREWELL_BUDGET = 1600;
const OUTSIDE_BUDGET = 33000;

const trianglesOf = (geometry: BufferGeometry): number => geometry.getAttribute('position').count / 3;

function trianglesDrawnBy(draw: (shape: ShapeBuilder) => void): number {
  const shape = new ShapeBuilder();
  draw(shape);
  return trianglesOf(shape.build());
}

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

it.each(DRAWN_MAPS)('builds the world of %s from its own look', (map) => {
  const steps = WorldView.assemble({ level: generateLevel('easy', 3, 0, map), entrants: [{ role: 'maruxa' }], atlas: new DataTexture(), speech: null });
  let step = steps.next();
  while (!step.done) step = steps.next();
  const sun = step.value.scene.children.find((child) => child instanceof DirectionalLight)!;
  expect(sun.color.getHex()).toBe(lookOf(map).light.sun);
  step.value.dispose();
});

it.each(DRAWN_MAPS)('introduces %s in every language, with a postcard and a miniature of its own', (map) => {
  for (const language of LANGUAGES) for (const text of [mapText(map, language).name, mapText(map, language).line]) expect(text, language).toBeTruthy();
  const { postcard, miniature } = lookOf(map);
  expect(postcard).toBeTruthy();
  expect(existsSync(new URL(`${map}/postcard.webp`, FOLDER))).toBe(true);
  expect(miniature).toContain('<path');
  expect(DRAWN_MAPS.filter((other) => lookOf(other).miniature === miniature)).toEqual([map]);
});

it.each(DRAWN_MAPS)('keeps the houses of %s light, and lighter still from afar', (map) => {
  for (const style of new Set(lookOf(map).town?.styles)) {
    for (const [shape, model] of Object.entries(style)) {
      const isPlain = PLAIN_SHAPES.some((plain) => plain === shape);
      for (const { build, back, lid } of variantsOf(model)) {
        expect(trianglesOf(build()), shape).toBeLessThanOrEqual(isPlain ? PLAIN_HOUSE_BUDGET : HOUSE_BUDGET);
        expect([back, lid], shape).toEqual([model.back, model.lid]);
      }
    }
  }
});

it.each(DRAWN_MAPS)('keeps the landmarks and the farewells of %s inside their budget, one by one and all around the maze', (map) => {
  const look = lookOf(map);
  look.zones.forEach(({ place, landmarks }, zone) => {
    landmarks.forEach(({ build }, index) => expect(trianglesDrawnBy((shape) => build(shape, 0, 0)), `${place} ${index}`).toBeLessThanOrEqual(LANDMARK_BUDGET));
    for (const isEastWest of [true, false]) expect(trianglesDrawnBy((shape) => look.farewell(shape, (across, out) => [across, out], isEastWest, zone)), place).toBeLessThanOrEqual(FAREWELL_BUDGET);
  });
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const level = generateLevel('hard', seed, roundOf(seed), map);
    const triangles = buildLandmarks(level, look, groundOf(level)).reduce((sum, stretch) => sum + trianglesOf(stretch), 0);
    expect(triangles, `seed ${seed}`).toBeLessThanOrEqual(OUTSIDE_BUDGET);
  }
});

it.each(DRAWN_MAPS)('lays every shore of %s outwards and ends it under what lies around the maze', (map) => {
  const { land, zones } = lookOf(map);
  for (const { place, shore } of zones) {
    const outs = shore.map(([out]) => out);
    expect(outs, place).toEqual([...new Set(outs)].sort((one, other) => one - other));
    expect(shore[shore.length - 1][1], place).toBeLessThan(land ? LAND_LEVEL : -1);
  }
});

it.each(DRAWN_MAPS.filter((map) => lookOf(map).town))('gives back every house of %s when the town is taken down', (map) => {
  const town = lookOf(map).town!;
  const level = generateLevel('normal', 5, 0, map);
  const view = new TownView(layTown(level, town.coats), town, groundOf(level));
  const meshes = view.group.children.filter((child) => child instanceof InstancedMesh);
  const resources = new Set(meshes.flatMap((mesh) => [mesh, mesh.geometry, mesh.material as Material]));
  expect(meshes.length).toBeGreaterThan(new Set(town.styles).size * 5);
  const freed = new Set<unknown>();
  for (const item of resources) (item as BufferGeometry).addEventListener('dispose', () => freed.add(item));
  view.dispose();
  expect([...resources].filter((item) => !freed.has(item)).map(({ type }) => type)).toEqual([]);
});
