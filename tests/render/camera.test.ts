import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA_TILT, CameraRig, areaOf, frameCircle, frameGround, frameRectangle, type Ground, MAP_TILT, raceWindow } from '../../src/render/CameraRig';
import { journeyAt, shotAt } from '../../src/render/journey';
import { groundInRace } from '../../src/render/WorldView';
import { MATCH, MAZE, RULES } from '../../src/sim/tuning';
import { DIFFICULTIES } from '../../src/sim/types';

const SCREENS = [[390, 844], [844, 390], [1280, 800], [360, 640]] as const;
const DROP_AT = -(MATCH.descentTicks + MATCH.countdownTicks);

function onScreen(rig: CameraRig, x: number, z: number): Vector3 {
  return new Vector3(x, 0, z).project(rig.camera);
}

describe.each(SCREENS)('the camera at %ix%i', (width, height) => {
  const rig = new CameraRig();
  rig.resize(width, height);

  it('shows the whole maze, centred, in the overview', () => {
    rig.show(frameRectangle(56, 50, rig.aspect));
    const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => onScreen(rig, x * 56, z * 50)));
    for (const { x, y } of corners) {
      expect(Math.abs(x)).toBeLessThanOrEqual(1.0001);
      expect(Math.abs(y)).toBeLessThanOrEqual(1.0001);
    }
    const heights = corners.map(({ y }) => y);
    expect(Math.max(...heights) + Math.min(...heights)).toBeCloseTo(0, 2);
    expect(Math.max(...corners.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]))).toBeGreaterThan(0.95);
  });

  it('fits the maze of the overview in the area that the screens leave free', () => {
    const free = { left: width * 0.25, top: height * 0.1, width: width * 0.7, height: height * 0.7 };
    rig.freeArea = free;
    rig.show(frameRectangle(56, 50, rig.freeAspect, MAP_TILT), undefined, 1);
    rig.freeArea = null;
    for (const [x, z] of [[-56, -50], [56, -50], [-56, 50], [56, 50]]) {
      const spot = onScreen(rig, x, z);
      const [left, top] = [((spot.x + 1) / 2) * width, ((1 - spot.y) / 2) * height];
      expect(left).toBeGreaterThanOrEqual(free.left - 0.5);
      expect(left).toBeLessThanOrEqual(free.left + free.width + 0.5);
      expect(top).toBeGreaterThanOrEqual(free.top - 0.5);
      expect(top).toBeLessThanOrEqual(free.top + free.height + 0.5);
    }
  });

  it('never cuts the vision circle while it follows the player', () => {
    rig.show({ x: 7, z: -4, distance: frameCircle(8.5, rig.aspect), tilt: CAMERA_TILT });
    for (let turn = 0; turn < 24; turn++) {
      const { x, y } = onScreen(rig, 7 + Math.cos(turn) * 8.5, -4 + Math.sin(turn) * 8.5);
      expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(1.03);
    }
  });
});

function groundOn(width: number, height: number, ground: number): Ground[] {
  const rig = new CameraRig();
  rig.resize(width, height);
  rig.show({ x: 0, z: 0, distance: frameGround(ground, { width, height }), tilt: CAMERA_TILT }, raceWindow({ width, height }), 1);
  return rig.groundCorners();
}

describe.each(DIFFICULTIES)('the ground in view during a race on %s', (difficulty) => {
  const { size, visionRadius } = RULES[difficulty];
  const side = size * MAZE.cell;
  const screens = [[390, 844], [844, 390], [1280, 800], [1920, 1080]];

  it.each([false, true])('is the same on every screen, whether from a lookout or not: %s', (isLookingFar) => {
    const areas = screens.map(([width, height]) => areaOf(groundOn(width, height, groundInRace({ size, difficulty }, isLookingFar))));
    expect(Math.max(...areas) / Math.min(...areas)).toBeLessThan(1.05);
    if (!isLookingFar) expect(areas[0] / (Math.PI * visionRadius ** 2)).toBeCloseTo(2.5, 1);
    for (const area of areas) expect(area / side ** 2).toBeLessThanOrEqual(0.4001);
  });

  it.each(screens)('never reaches both ends of the maze at once at %ix%i', (width, height) => {
    const across = groundOn(width, height, groundInRace({ size, difficulty }, false));
    for (const axis of ['x', 'z'] as const) {
      const places = across.map((corner) => corner[axis]);
      expect(Math.max(...places) - Math.min(...places)).toBeLessThan(side);
    }
  });
});

it('keeps at least two corridors at each side on the narrowest phones', () => {
  const rig = new CameraRig();
  rig.resize(320, 900);
  rig.show({ x: 0, z: 0, distance: frameGround(567, { width: 320, height: 900 }), tilt: CAMERA_TILT }, raceWindow({ width: 320, height: 900 }), 1);
  for (const side of [-7.2, 7.2]) expect(Math.abs(onScreen(rig, side, 0).x)).toBeLessThanOrEqual(1.0001);
  expect(areaOf(groundOn(320, 900, 567))).toBeGreaterThan(567);
});

it('puts the player a bit above the middle on upright screens and in the middle on wide ones', () => {
  for (const [width, height, share] of [[390, 844, 0.46], [1280, 800, 0.5]]) {
    const rig = new CameraRig();
    rig.resize(width, height);
    rig.show({ x: 3, z: 5, distance: 40, tilt: CAMERA_TILT }, raceWindow({ width, height }), 1);
    const { x, y } = onScreen(rig, 3, 5);
    expect(x).toBeCloseTo(0);
    expect((1 - y) / 2).toBeCloseTo(share);
  }
});

it('keeps north up and the same tilt wherever it looks', () => {
  const rig = new CameraRig();
  rig.show({ x: 12, z: 30, distance: 40, tilt: CAMERA_TILT });
  const away = rig.camera.position.clone().sub(rig.focus);
  expect(away.x).toBeCloseTo(0);
  expect(Math.atan2(away.y, away.z)).toBeCloseTo(CAMERA_TILT);
  expect(onScreen(rig, 12, 20).y).toBeGreaterThan(onScreen(rig, 12, 40).y);
});

describe('the way down', () => {
  const above = { x: 0, z: 2, distance: 160, tilt: MAP_TILT };
  const below = { x: 1, z: 0, distance: 50, tilt: CAMERA_TILT };

  it('starts wide, ends on the player and never goes back up', () => {
    let last = Infinity;
    for (let tick = DROP_AT - 30; tick <= DROP_AT + MATCH.descentTicks + 10; tick++) {
      const { distance } = shotAt(journeyAt(tick, false), above, below);
      expect(distance).toBeLessThanOrEqual(last);
      last = distance;
    }
    expect(shotAt(journeyAt(DROP_AT, false), above, below)).toEqual(above);
    expect(shotAt(journeyAt(-MATCH.countdownTicks, false), above, below)).toEqual(below);
  });

  it('cuts behind a fade with reduced motion, without travelling', () => {
    for (let tick = DROP_AT - 60; tick < 0; tick++) expect([0, 1]).toContain(journeyAt(tick, true).descent);
    expect(journeyAt(DROP_AT, true).fade).toBe(1);
    expect(journeyAt(DROP_AT + 20, true).fade).toBe(0);
  });
});
