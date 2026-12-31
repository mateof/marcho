import { Euler, Quaternion, Vector3 } from 'three';
import type { Point } from '../rig';

export interface Pose {
  bones: Record<string, Quaternion>;
  faces: Record<string, number>;
  shift: Point;
  stretch: number;
}

export interface Clip {
  seconds: number;
  loops: boolean;
  at(seconds: number): Pose;
}

export const TAU = Math.PI * 2;

export const turned = (x: number, y = 0, z = 0): Quaternion => new Quaternion().setFromEuler(new Euler(x, y, z));

export const stillPose = (): Pose => ({ bones: {}, faces: {}, shift: [0, 0, 0], stretch: 1 });

const SHOULDER = new Vector3(0.19, 0.765, 0);
const UPPER = new Vector3(0.11, -0.145, 0);
const FORE = new Vector3(0.075, -0.165, 0.025);
const UPPER_LENGTH = UPPER.length();
const FORE_LENGTH = FORE.length();
const REACH = UPPER_LENGTH + FORE_LENGTH;
const EASY_REACH = REACH * 0.85;

function stretched(distance: number): number {
  if (distance < EASY_REACH) return Math.max(distance, 0.06);
  const room = REACH - EASY_REACH;
  return REACH - room * Math.exp((EASY_REACH - distance) / room);
}

export type Hand = 'L' | 'R';

export function reach(hand: Hand, target: Point, elbow: Point = [0.6, -0.1, -1]): Record<string, Quaternion> {
  const side = hand === 'L' ? 1 : -1;
  const mirrored = ([x, y, z]: Point): Vector3 => new Vector3(x * side, y, z);
  const from = mirrored([SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const upper = mirrored([UPPER.x, UPPER.y, UPPER.z]).normalize();
  const fore = mirrored([FORE.x, FORE.y, FORE.z]).normalize();
  const line = mirrored(target).sub(from);
  const far = stretched(line.length());
  line.normalize();
  const along = (UPPER_LENGTH ** 2 - FORE_LENGTH ** 2 + far ** 2) / (2 * far);
  const out = Math.sqrt(Math.max(0, UPPER_LENGTH ** 2 - along ** 2));
  const pole = mirrored(elbow);
  pole.addScaledVector(line, -pole.dot(line)).normalize();
  const bend = line.clone().multiplyScalar(along).addScaledVector(pole, out);
  const end = line.clone().multiplyScalar(far).sub(bend).normalize();
  const first = new Quaternion().setFromUnitVectors(upper, bend.normalize());
  const second = new Quaternion().setFromUnitVectors(fore, end.applyQuaternion(first.clone().invert()));
  return { [`upperArm${hand}`]: first, [`foreArm${hand}`]: second };
}

export function carried(arm: Record<string, Quaternion>, wanted: Quaternion): Record<string, Quaternion> {
  const forearm = arm.upperArmL.clone().multiply(arm.foreArmL);
  return { ...arm, held: forearm.invert().multiply(wanted) };
}

export function over(base: Pose, change: Partial<Pose>): Pose {
  return { ...base, ...change, bones: { ...base.bones, ...change.bones }, faces: { ...base.faces, ...change.faces } };
}

export function mixPoses(from: Pose, to: Pose, share: number): Pose {
  const bones: Record<string, Quaternion> = {};
  for (const name of new Set([...Object.keys(from.bones), ...Object.keys(to.bones)])) {
    bones[name] = (from.bones[name] ?? new Quaternion()).clone().slerp(to.bones[name] ?? new Quaternion(), share);
  }
  const faces: Record<string, number> = {};
  for (const name of new Set([...Object.keys(from.faces), ...Object.keys(to.faces)])) {
    faces[name] = (from.faces[name] ?? 0) * (1 - share) + (to.faces[name] ?? 0) * share;
  }
  const blend = (index: 0 | 1 | 2): number => from.shift[index] * (1 - share) + to.shift[index] * share;
  return { bones, faces, shift: [blend(0), blend(1), blend(2)], stretch: from.stretch * (1 - share) + to.stretch * share };
}
