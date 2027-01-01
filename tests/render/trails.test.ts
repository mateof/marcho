import { MeshBasicMaterial, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { laneOf, ThreadTrail } from '../../src/render/actors/threadPieces';
import { CAMERA_FIELD, CAMERA_TILT, CameraRig } from '../../src/render/CameraRig';
import { BODY_ROOM, Vision } from '../../src/render/core/Vision';
import { EdgeMarks, edgeSpots, MARK_REACH } from '../../src/render/effects/EdgeMarks';
import { KNOCK, Particles } from '../../src/render/effects/Particles';
import { lookOf } from '../../src/render/maps';
import { buildCoast } from '../../src/render/maze/coast';
import { groundOf } from '../../src/render/maze/ground';
import { buildLandmarks, landmarkRow } from '../../src/render/maze/landmarks';
import { PLAYABLE_MAPS } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';

it('lays one strand for each stretch and braids it on the way back', () => {
  const trail = new ThreadTrail(5, 0.2);
  const thread = [12];
  for (const cell of [13, 14, 13, 12]) {
    thread.push(cell);
    trail.follow(thread);
  }
  trail.follow([...thread, 11]);
  expect(trail.strands.map(({ plies }) => plies)).toEqual([2, 2]);
});

it('does not draw a strand across the walls when a player is reeled in', () => {
  const trail = new ThreadTrail(5, 0);
  trail.follow([12, 13, 14, 0, 1, 2]);
  expect(trail.strands).toHaveLength(3);
});

it('gives each player a lane of their own', () => {
  expect(new Set([0, 1, 2, 3].map(laneOf)).size).toBe(4);
});

const SCREENS = [
  { width: 390, height: 844, covered: [[12, 10, 48, 48], [147, 10, 96, 46], [294, 10, 84, 40], [12, 66, 120, 42], [12, 617, 366, 58], [298, 752, 76, 76]] },
  { width: 844, height: 390, covered: [[12, 10, 48, 48], [374, 10, 96, 46], [748, 10, 84, 40], [32, 238, 120, 120], [282, 258, 280, 40], [656, 206, 76, 76], [744, 290, 84, 84]] },
];

it.each(SCREENS)('sticks the marks to the edge of the screen, apart and out of the way of the controls, at $width x $height', ({ width, height, covered }) => {
  const frame = { left: 4, top: 4, width: width - 8, height: height - 8 };
  const areas = covered.map(([left, top, wide, tall]) => ({ left, top, width: wide, height: tall }));
  for (let turn = 0; turn < 72; turn++) {
    const angle = (turn / 72) * Math.PI * 2;
    const ways = [0, 0.05, 0.1].map((aside) => ({ x: Math.cos(angle + aside), y: Math.sin(angle + aside) }));
    const spots = edgeSpots(frame, areas, { x: width / 2, y: height * 0.46 }, ways);
    spots.forEach(({ x, y, turnX, turnY }, index) => {
      expect([turnX, turnY]).toEqual([expect.closeTo(ways[index].x), expect.closeTo(ways[index].y)]);
      const toEdge = Math.min(x - frame.left, y - frame.top, frame.left + frame.width - x, frame.top + frame.height - y);
      expect(toEdge).toBeCloseTo(MARK_REACH);
      for (const { left, top, width: wide, height: tall } of areas) {
        expect(Math.hypot(Math.max(left - x, 0, x - left - wide), Math.max(top - y, 0, y - top - tall))).toBeGreaterThanOrEqual(MARK_REACH);
      }
      for (const other of spots.slice(index + 1)) expect(Math.hypot(other.x - x, other.y - y)).toBeGreaterThanOrEqual(MARK_REACH * 2);
    });
  }
});

it('points straight at what it marks when nothing is in the way', () => {
  const [spot] = edgeSpots({ left: 0, top: 0, width: 400, height: 800 }, [], { x: 100, y: 300 }, [{ x: 0, y: 5 }]);
  expect(spot).toMatchObject({ x: expect.closeTo(100), y: expect.closeTo(800 - MARK_REACH), turnX: 0, turnY: 1 });
});

it.each([
  ['north', 0, -40, 0, -1],
  ['south', 0, 40, 0, 1],
  ['east', 40, 0, 1, 0],
  ['west', -40, 0, -1, 0],
])('puts the mark of what is to the %s on that side of the screen and points it there', (_, x, z, across, down) => {
  const [width, height] = [800, 600];
  const rig = new CameraRig();
  rig.resize(width, height);
  rig.show({ x: 0, z: 0, distance: 40, tilt: CAMERA_TILT });
  const marks = new EdgeMarks();
  marks.update({ x: 0, z: 0 }, rig, [{ x, z, kind: 'chaser' }]);
  const spot = [width / 2 + across * (width / 2 - MARK_REACH), height / 2 + down * (height / 2 - MARK_REACH), across, down];
  expect([...marks.mesh.geometry.getAttribute('place').array.slice(0, 4)]).toEqual(spot.map((value) => expect.closeTo(value, 3)));
  marks.dispose();
});

it.each([
  { own: 3, other: -2 },
  { own: -2, other: 3 },
])('points from the height of the player, $own, to the height of what it marks, $other', ({ own, other }) => {
  const [width, height] = [800, 600];
  const groundAt = (x: number): number => (x < 6 ? own : other);
  const rig = new CameraRig();
  rig.resize(width, height);
  rig.show({ x: 0, z: 0, distance: 40, tilt: CAMERA_TILT, height: own });
  const pixelOf = (x: number, y: number, z: number): { x: number; y: number } => {
    const place = new Vector3(x, y, z).project(rig.camera);
    return { x: ((place.x + 1) / 2) * width, y: ((1 - place.y) / 2) * height };
  };
  const marks = new EdgeMarks(groundAt);
  marks.update({ x: 0, z: 0 }, rig, [{ x: 12, z: 3, kind: 'chaser' }]);
  const [from, to] = [pixelOf(0, own, 0), pixelOf(12, other, 3)];
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  const [x, y, turnX, turnY] = marks.mesh.geometry.getAttribute('place').array;
  expect([turnX, turnY]).toEqual([expect.closeTo((to.x - from.x) / long, 3), expect.closeTo((to.y - from.y) / long, 3)]);
  expect((x - from.x) * turnY - (y - from.y) * turnX).toBeCloseTo(0, 1);
  marks.dispose();
});

it('still sees a body whose centre has just left the picture, but not one further away', () => {
  const rig = new CameraRig();
  rig.resize(800, 600);
  rig.show({ x: 0, z: 0, distance: 40, tilt: CAMERA_TILT });
  const vision = new Vision();
  vision.look(rig.camera);
  const right = (Math.tan((CAMERA_FIELD * Math.PI) / 360) * 40 * 800) / 600;
  expect(vision.sees(right + 1, 0)).toBe(false);
  expect(vision.sees(right + 1, 0, BODY_ROOM)).toBe(true);
  expect(vision.sees(right + 6, 0, BODY_ROOM)).toBe(false);
});

it.each(PLAYABLE_MAPS)('splits the landmarks of %s so that the ones out of the picture are not drawn', (map) => {
  const level = generateLevel('hard', 5, 0, map);
  const stretches = buildLandmarks(level, lookOf(map), groundOf(level));
  const side = 31 * 3.2;
  expect(stretches.length).toBeGreaterThan(12);
  for (const stretch of stretches) {
    stretch.computeBoundingSphere();
    expect(stretch.boundingSphere!.radius).toBeLessThan(side / 4);
  }
});

it('splits the coast without losing any of it', () => {
  const stretches = buildCoast(40, 5, lookOf('porto').zones);
  const triangles = stretches.map((stretch) => stretch.getIndex()!.count / 3);
  expect(triangles.reduce((sum, count) => sum + count, 0)).toBe(1840);
  for (const { boundingSphere } of stretches) expect(boundingSphere!.radius).toBeLessThan(40);
});

it('draws only the specks that are still in the air', () => {
  const particles = new Particles(new MeshBasicMaterial());
  particles.burst({ ...KNOCK, x: 0, y: 1, z: 0 });
  particles.update(0.05);
  expect(particles.mesh.count).toBe(KNOCK.count);
  particles.update(5);
  expect(particles.mesh.count).toBe(0);
  expect(particles.mesh.visible).toBe(false);
  particles.dispose();
});

it('keeps the landmarks away from the way out and from each other', () => {
  const widths = [4, 6, 3];
  const row = landmarkRow(widths, 40, 8);
  expect(row.length).toBeGreaterThan(6);
  row.forEach(({ index, along }, place) => {
    expect(Math.abs(along - 8) - widths[index] / 2).toBeGreaterThanOrEqual(4.5);
    const next = row[place + 1];
    if (next) expect(next.along - widths[next.index] / 2).toBeGreaterThan(along + widths[index] / 2);
  });
});
