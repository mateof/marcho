import { type BufferGeometry, Color, DataTexture, MeshBasicMaterial } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lookOf } from '../../src/render/maps';
import { Land } from '../../src/render/maze/Land';
import { Sea } from '../../src/render/maze/Sea';
import { WorldView } from '../../src/render/WorldView';
import { PLAYABLE_MAPS } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';
import { stubCanvas } from '../support/blankCanvas';

const HALF = 40;
const MOST_TRIANGLES = 25000;
const look = lookOf('santiago').land!;
const landOf = (seed: number): BufferGeometry => new Land(HALF, seed, look, new MeshBasicMaterial()).mesh.geometry;

function corners(geometry: BufferGeometry): { out: number; y: number; color: Color }[] {
  const [place, tint] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  return Array.from({ length: place.count }, (_, index) => ({
    out: Math.max(Math.abs(place.getX(index)), Math.abs(place.getZ(index))) - HALF,
    y: place.getY(index),
    color: new Color().fromBufferAttribute(tint, index),
  }));
}

describe('the land around a maze', () => {
  beforeEach(stubCanvas);
  afterEach(() => vi.unstubAllGlobals());

  it.each([1, 2, 3, 4, 5, 6])('keeps its trees and hills off the streets and reaches the horizon with seed %i', (seed) => {
    const land = corners(landOf(seed));
    expect(Math.min(...land.filter(({ y }) => y > 0.1).map(({ out }) => out))).toBeGreaterThan(6);
    expect(Math.max(...land.map(({ out }) => out))).toBeGreaterThan(400);
    expect(land.length / 3).toBeLessThan(MOST_TRIANGLES);
  });

  it('fades into the mist far away, on the ground', () => {
    const mist = new Color(look.mist);
    for (const { out, y, color } of corners(landOf(3))) if (out > 60 && y <= 0) expect(Math.abs(color.r - mist.r) + Math.abs(color.g - mist.g) + Math.abs(color.b - mist.b)).toBeLessThan(0.001);
  });

  it('comes from the seed', () => {
    const placesOf = (seed: number): string => landOf(seed).getAttribute('position').array.join();
    expect(placesOf(4)).toBe(placesOf(4));
    expect(placesOf(4)).not.toBe(placesOf(5));
  });

  it.each(PLAYABLE_MAPS)('puts either the sea or the land around %s, and boats only on the sea', (map) => {
    const { land, sea, buildBoat } = lookOf(map);
    expect([Boolean(sea), Boolean(buildBoat)]).toEqual([!land, !land]);
    const taken = [vi.spyOn(Sea.prototype, 'dispose'), vi.spyOn(Land.prototype, 'dispose')].map((spy) => (spy.mockClear(), spy));
    const steps = WorldView.assemble({ level: generateLevel('easy', 3, 0, map), entrants: [{ role: 'maruxa' }], atlas: new DataTexture(), speech: null });
    let step = steps.next();
    while (!step.done) step = steps.next();
    step.value.dispose();
    expect(taken.map(({ mock }) => mock.calls.length)).toEqual(land ? [0, 1] : [1, 0]);
  });

  it('is only Santiago, which lies away from the coast', () => {
    expect(PLAYABLE_MAPS.filter((map) => lookOf(map).land)).toEqual(['santiago']);
  });
});
