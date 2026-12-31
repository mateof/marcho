import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA_TILT, CameraRig, frameCircle, frameRectangle, MAP_TILT } from '../../src/render/CameraRig';
import { journeyAt, shotAt, visionAt } from '../../src/render/journey';
import { MATCH } from '../../src/sim/tuning';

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

  it('closes the vision to the real radius before the countdown', () => {
    expect(visionAt(journeyAt(DROP_AT - 1, false), 34, 8.5)).toBe(Infinity);
    expect(visionAt(journeyAt(-MATCH.countdownTicks, false), 34, 8.5)).toBeCloseTo(8.5);
  });

  it('cuts behind a fade with reduced motion, without travelling', () => {
    for (let tick = DROP_AT - 60; tick < 0; tick++) expect([0, 1]).toContain(journeyAt(tick, true).descent);
    expect(journeyAt(DROP_AT, true).fade).toBe(1);
    expect(journeyAt(DROP_AT + 20, true).fade).toBe(0);
  });
});
