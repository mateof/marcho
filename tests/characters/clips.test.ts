import type { Quaternion } from 'three';
import { describe, expect, it } from 'vitest';
import { mixPoses, type Pose } from '../../src/characters/animation/pose';
import { poseAt } from '../../src/characters/animation/Animator';
import { DIZZY_SECONDS, playerClips, STEPS_PER_SECOND } from '../../src/characters/animation/playerClips';
import { DIZZY_SKEINS, trinketsAt } from '../../src/characters/animation/trinkets';
import { CAST, ROLE_IDS, type Role } from '../../src/characters/cast';
import { MORPHS } from '../../src/characters/morphs';
import { PERSON_IDS } from '../../src/characters/people';
import { BODIES } from '../../src/characters/wardrobe/pieces';

const STEP = 1 / 240;
const FASTEST_TURN = 40;
const FASTEST_FACE = 30;
const FASTEST_SHIFT = 2.6;
const FASTEST_STRETCH = 6;

const roles = ROLE_IDS.map((id) => [id, CAST[id] as Role] as const);
const clips = roles.flatMap(([id, role]) => Object.entries(role.clips).map(([name, clip]) => ({ id, name, clip, role })));

const turnBetween = (from: Quaternion, to: Quaternion): number => from.angleTo(to);

function expectSmooth(from: Pose, to: Pose, seconds: number): void {
  for (const [name, turn] of Object.entries(to.bones)) expect(turnBetween(from.bones[name], turn), name).toBeLessThan(FASTEST_TURN * seconds);
  for (const name of new Set([...Object.keys(from.faces), ...Object.keys(to.faces)])) {
    expect(Math.abs((to.faces[name] ?? 0) - (from.faces[name] ?? 0)), name).toBeLessThan(FASTEST_FACE * seconds);
  }
  expect(Math.hypot(...to.shift.map((value, axis) => value - from.shift[axis]))).toBeLessThan(FASTEST_SHIFT * seconds);
  expect(Math.abs(to.stretch - from.stretch)).toBeLessThan(FASTEST_STRETCH * seconds);
}

describe('animations', () => {
  it.each(clips)('$id moves through $name without jumps', ({ clip }) => {
    let last = poseAt(clip, 0);
    for (let seconds = STEP; seconds < clip.seconds; seconds += STEP) {
      const pose = poseAt(clip, seconds);
      expectSmooth(last, pose, STEP);
      last = pose;
    }
  });

  it.each(clips.filter(({ clip }) => clip.loops))('$id closes the loop of $name', ({ clip }) => {
    expectSmooth(clip.at(clip.seconds - STEP), clip.at(0), STEP);
  });

  it.each(clips)('$id only uses its own bones and faces in $name', ({ clip, role }) => {
    const bones = new Set(role.bones.map(({ name }) => name));
    for (const share of [0, 0.3, 0.6, 1]) {
      const pose = clip.at(clip.seconds * share);
      expect(Object.keys(pose.bones).filter((name) => !bones.has(name))).toEqual([]);
      expect(Object.keys(pose.faces).filter((name) => !(MORPHS as readonly string[]).includes(name))).toEqual([]);
    }
  });

  it.each(PERSON_IDS)('%s runs with the same clip shape in every outfit', (id) => {
    for (const body of BODIES) expect(playerClips(id, body).run.seconds).toBeCloseTo(2 / STEPS_PER_SECOND);
  });

  it('each player celebrates and gestures in their own way', () => {
    for (const name of ['cheer', 'gesture'] as const) {
      const seen = new Set(PERSON_IDS.map((id) => JSON.stringify(playerClips(id, 'farmer')[name].at(0.9))));
      expect(seen.size).toBe(PERSON_IDS.length);
    }
  });

  it('turns off the dizzy skeins one by one', () => {
    const lit = (seconds: number): number => trinketsAt('suso', 'dizzy', seconds).filter(({ size }) => size > 0.01).length;
    const third = DIZZY_SECONDS / DIZZY_SKEINS;
    expect([0.5, 1.5, 2.5].map((share) => lit(share * third))).toEqual([3, 2, 1]);
    expect(lit(DIZZY_SECONDS)).toBe(0);
  });

  it('blends between two clips without leaving either pose', () => {
    const { idle, run } = playerClips('maruxa', 'farmer');
    const from = idle.at(1);
    const to = run.at(0.1);
    expect(mixPoses(from, to, 0).bones.head.angleTo(from.bones.head)).toBeCloseTo(0);
    expect(mixPoses(from, to, 1).bones.head.angleTo(to.bones.head)).toBeCloseTo(0);
    expect(mixPoses(from, to, 0.5).stretch).toBeCloseTo((from.stretch + to.stretch) / 2);
  });
});
