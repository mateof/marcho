import { describe, expect, it } from 'vitest';
import { batchWalls, WallView } from '../../src/render/maze/WallView';
import { CAMERA_TILT } from '../../src/render/CameraRig';
import { hides, screenOf, WallLowering } from '../../src/render/maze/WallLowering';
import { layWalls, WALL, type WallPiece } from '../../src/render/maze/wallLayout';
import { lookOf } from '../../src/render/maps';
import { porto } from '../../src/render/maps/porto';
import { ZONES_PER_MAP, zoneOnSide } from '../../src/render/maze/zones';
import { generateLevel } from '../../src/sim/maze/generate';
import { PLAYABLE_MAPS, UPCOMING_MAPS } from '../../src/sim/maps';
import { DIFFICULTIES } from '../../src/sim/types';
import { type BufferGeometry, Color, InstancedMesh, PerspectiveCamera, Triangle } from 'three';

const wall = (z: number, along: 'x' | 'z' = 'x'): WallPiece => ({ x: 0, z, shape: 'run', along, zone: 3, variant: 0 });
const EVERY_ZONE = [...PLAYABLE_MAPS, ...UPCOMING_MAPS].flatMap((map) => lookOf(map).zones.map((zone) => [`${zone.place} of ${map}`, zone] as const));
const luminance = (color: number): number => {
  const { r, g, b } = new Color(color);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

function paintOf(geometry: BufferGeometry): number {
  const solid = geometry.index ? geometry.toNonIndexed() : geometry;
  const [places, colours] = [solid.getAttribute('position'), solid.getAttribute('color')];
  const face = new Triangle();
  let [area, light] = [0, 0];
  for (let start = 0; start < places.count; start += 3) {
    face.setFromAttributeAndIndices(places, start, start + 1, start + 2);
    const size = face.getArea();
    area += size;
    for (const corner of [0, 1, 2]) light += (size / 3) * (0.2126 * colours.getX(start + corner) + 0.7152 * colours.getY(start + corner) + 0.0722 * colours.getZ(start + corner));
  }
  return light / area;
}

describe.each(DIFFICULTIES)('the walls of a level on %s', (difficulty) => {
  const pieces = layWalls(generateLevel(difficulty, 5));

  it('puts every piece in exactly one batch and keeps the batches few', () => {
    const batches = batchWalls(pieces);
    expect(batches.flat().sort((a, b) => a - b)).toEqual(pieces.map((_, index) => index));
    expect(batches.length).toBeLessThanOrEqual(16);
  });

  it('never lays two pieces on the same spot', () => {
    expect(new Set(pieces.map(({ x, z }) => `${x.toFixed(2)}:${z.toFixed(2)}`)).size).toBe(pieces.length);
  });
});

it('draws the walls seen from afar with less than half the triangles', () => {
  const weight = (geometry: BufferGeometry): number => geometry.getAttribute('position').count / 3;
  for (const { place: name, walls } of porto.zones) {
    for (const variant of [0, 1, 2]) {
      expect(weight(walls.far.run(variant)), `${name} ${variant}`).toBeLessThan(weight(walls.near.run(variant)) / 2);
    }
  }
});

it('draws in detail only the walls around the player, and none out of the picture', () => {
  const level = generateLevel('hard', 5);
  const pieces = layWalls(level);
  const walls = new WallView(pieces, porto.zones);
  const camera = new PerspectiveCamera(30, 1.6, 1, 900);
  const shown = (height: number, x: number, reach: number): number[] => {
    camera.position.set(x, height, 0.01);
    camera.lookAt(x, 0, 0);
    walls.update([], 1 / 60, { x, z: 0, reach, camera });
    const [near, far] = [0, 1].map((side) => walls.group.children.slice(1).filter((_, index) => index % 2 === side));
    return [near, far].map((piles) => piles.reduce((sum, pile) => sum + (pile as InstancedMesh).count, 0));
  };
  expect(shown(400, 0, -Infinity)).toEqual([0, pieces.length]);
  const [near, far] = shown(60, 0, 8);
  expect(near).toBeGreaterThan(20);
  expect(near).toBeLessThan(pieces.length / 5);
  expect(near + far).toBeLessThan(pieces.length / 2);
  const shadows = walls.group.children[0] as InstancedMesh;
  const shading = (): number => {
    shadows.onBeforeShadow(...([] as unknown as Parameters<InstancedMesh['onBeforeShadow']>));
    return shadows.count;
  };
  expect(shading(), 'the walls just out of the picture still cast their shadow into it').toBeGreaterThan(near + far);
  expect(shading()).toBeLessThan(pieces.length / 2);
  shown(400, 0, -Infinity);
  expect(shading()).toBe(pieces.length);
  walls.dispose();
});

describe('the wall in front of a player', () => {
  const front = 1.6;

  it('hides whoever stands right behind it and nobody else', () => {
    expect(hides(screenOf(wall(front)), { x: 0, z: front - 0.65 })).toBe(true);
    expect(hides(screenOf(wall(front)), { x: 0, z: front - 2 })).toBe(false);
    expect(hides(screenOf(wall(front)), { x: 0, z: front + 0.8 })).toBe(false);
    expect(hides(screenOf(wall(front)), { x: 3, z: front - 0.65 })).toBe(false);
  });

  it('hides a big neighbour from further away than a player', () => {
    expect(hides(screenOf(wall(front)), { x: 0, z: front - 1.6 })).toBe(false);
    expect(hides(screenOf(wall(front)), { x: 0, z: front - 1.6, reach: 1 })).toBe(true);
  });

  it('hides from further away when the camera leans more', () => {
    const body = { x: 0, z: front - 1.6 };
    expect(hides(screenOf(wall(front)), body, CAMERA_TILT)).toBe(false);
    expect(hides(screenOf(wall(front)), body, CAMERA_TILT - 0.15)).toBe(true);
  });

  it('goes down quickly, stays down and comes back up', () => {
    const lowering = new WallLowering([wall(front), wall(front + 3.2)].map(screenOf));
    const body = [{ x: 0, z: front - 0.65 }];
    for (let frame = 0; frame < 12; frame++) lowering.update(body, 1 / 60);
    expect([...lowering.dips]).toEqual([1, 0]);
    expect(lowering.update(body, 1 / 60)).toEqual([]);
    for (let frame = 0; frame < 12; frame++) lowering.update([], 1 / 60);
    expect([...lowering.dips]).toEqual([0, 0]);
  });
});

it('gives each side its own zone whatever the seed', () => {
  for (const seed of [0, 1, 7, 2 ** 31]) {
    expect(new Set(([0, 1, 2, 3] as const).map((side) => zoneOnSide(seed, side))).size).toBe(ZONES_PER_MAP);
  }
});

it.each(EVERY_ZONE)('keeps the walls of %s, or its roofs where there are houses, three times darker than the paint of its floor', (_, zone) => {
  const darks = 'walls' in zone ? [0, 1, 2].map((variant) => paintOf(zone.walls.near.run(variant))) : [luminance(zone.tones.wall)];
  for (const dark of darks) expect((luminance(zone.floor.joints) + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(3);
  expect(WALL.height).toBeGreaterThan(1);
});
