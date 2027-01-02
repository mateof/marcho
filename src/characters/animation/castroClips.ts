import { mix, smooth, TAU } from '../math';
import type { Point } from '../rig';
import { BEAST_WARNS } from './beastClips';
import { carried, type Clip, type Pose, reach, stillPose, turned } from './pose';
import { blinks, held } from './timing';
import { strides } from './villagerClips';

type Turn = readonly [x: number, y?: number, z?: number];

const clip = (seconds: number, loops: boolean, at: Clip['at']): Clip => ({ seconds, loops, at });
const wave = (now: number, seconds: number, times = 1): number => Math.sin((now / seconds) * TAU * times);

const posing = (chest: Turn, head: Turn, left: Point, holding: Turn, right: Point, faces: Pose['faces'], legs: Pose['bones'] = strides(0, 0, 0), lift = 0): Pose => ({
  ...stillPose(),
  bones: { chest: turned(...chest), head: turned(...head), ...carried(reach('L', left), turned(...holding)), ...reach('R', right), skirt: turned(0), ...legs },
  faces: { blink: 0, prop: 0, ...faces },
  shift: [0, lift, 0],
});

const MILL_WARNS = 1.2;

const spilling = (now: number, seconds: number, jump: number, shaken: number): Pose => ({ ...stillPose(), bones: { root: turned(0, 0, wave(now, seconds, 4) * 0.07 * shaken) }, faces: { jump } });

export const muinoClips = {
  idle: clip(2.4, true, (now) => spilling(now, 2.4, 0, 0.12)),
  warning: clip(MILL_WARNS, false, (now) => spilling(now, 0.6, smooth(0, 0.3, now) * (0.35 + Math.abs(wave(now, 0.4)) * 0.5), 1)),
  jump: clip(0.6, true, (now) => spilling(now, 0.6, 0.45 + Math.abs(wave(now, 0.6)) * 0.55, 1)),
};

const trundling = (now: number, seconds: number, calm: number, turns: number): Pose => ({
  ...stillPose(),
  bones: { root: turned(0, 0, wave(now, seconds, 3) * 0.035 * (1 - calm)), wheel: turned((now / seconds) * TAU * turns) },
  faces: { calm, blink: 0 },
});

export const moaClips = {
  idle: clip(2.4, true, (now) => trundling(now, 2.4, 1, 0)),
  warning: clip(MILL_WARNS, false, (now) => trundling(now, MILL_WARNS, 1 - smooth(0, MILL_WARNS * 0.9, now), 0)),
  run: clip(0.8, true, (now) => trundling(now, 0.8, 0, 1)),
};

const forging = (blow: number, pump: number, faces: Pose['faces']): Pose => posing([0.05 + pump * 0.08], [-0.08 - pump * 0.1], [mix(0.36, 0.54, blow), mix(0.62, 0.92, blow), 0.28], [1.3 - blow * 1.6], [0.52, 0.62 - pump * 0.08, 0.3], { flame: 0, ...faces });

export const ferreiroClips = {
  idle: clip(1.6, true, (now) => forging(Math.max(0, wave(now, 1.6, 2)) * 0.9, 0.2, { prop: 0.1 + wave(now, 1.6) * 0.1, blink: blinks(now, [0.9]) })),
  warning: clip(0.7, false, (now) => {
    const swell = smooth(0, 0.6, now);
    return forging(0.15, -swell * 0.9, { prop: swell, browUp: swell, flame: swell * 0.1 });
  }),
  flame: clip(0.6, true, (now) => forging(0.35, 1, { prop: 0.08, flame: 0.88 + wave(now, 0.6, 3) * 0.12, laugh: 0.8 })),
  burp: clip(0.9, false, (now) => forging(0.3, 1 - smooth(0.1, 0.8, now), { blink: held(0.15, 0.7, now) })),
};

const searching = (lens: number, glance: number, sweep: number, faces: Pose['faces']): Pose =>
  posing([mix(0.2, -0.04, lens), glance * 0.25], [mix(0.14, -0.3, lens), glance * 0.4], [mix(0.46, 0.44, lens), mix(0.62, 0.86, lens), mix(0.2, 0.36, lens)], [mix(-1.4, -1, lens), mix(-1, 0, lens), mix(Math.PI, 2.5, lens) + glance * 0.2], [mix(0.24, 0.44, lens) + sweep * 0.09, mix(0.4, 0.5, lens), mix(0.34, 0.1, lens)], faces);

export const arqueologaClips = {
  idle: clip(2.4, true, (now) => searching(0, 0, wave(now, 2.4, 3), { blink: 0.5 + blinks(now, [0.7, 1.9]) * 0.5 })),
  warning: clip(0.7, false, (now) => searching(smooth(0, 0.6, now), 0, 0, { browUp: smooth(0, 0.3, now), wide: smooth(0, 0.4, now) * 0.6 })),
  watching: clip(1.2, true, (now) => searching(1, wave(now, 1.2) * 0.5, 0, { prop: 1, browSkew: 1 })),
};

const SEATED: Pose['bones'] = { thighL: turned(-1.45, 0.22), thighR: turned(-1.45, -0.22), shinL: turned(0.12), shinR: turned(0.12), skirt: turned(-0.5) };

const guarding = (raised: number, chest: Turn, head: Turn, faces: Pose['faces'], legs?: Pose['bones'], lift?: number): Pose =>
  posing(chest, head, [mix(0.36, 0.48, raised), mix(0.5, 0.74, raised), 0.2], [0], [mix(0.36, 0.48, raised), mix(0.46, 0.92, raised), 0.1], faces, legs, lift);

export const guerreiroClips = {
  idle: clip(3, true, () => guarding(0, [0], [0], { blink: 1 })),
  warning: clip(BEAST_WARNS, false, (now) => {
    const wakes = smooth(0.05, 0.4, now);
    const shake = wave(now, 1, 7) * wakes * 0.2;
    return guarding(wakes, [-wakes * 0.12, shake], [-wakes * 0.14, -shake], { blink: 1 - wakes, browAngry: wakes, effort: wakes * 0.8 });
  }),
  run: clip(0.56, true, (now) => {
    const swing = wave(now, 0.56);
    return guarding(0.5 + swing * 0.3, [0.14, -swing * 0.12], [-0.18], { browAngry: 0.8, effort: 0.6 }, strides((now / 0.56) * TAU, 0.75, 0.9), (1 - Math.abs(swing)) * 0.05);
  }),
  giveUp: clip(2.4, true, (now) => guarding(0, [0.3 + wave(now, 2.4, 3) * 0.05], [0.06, wave(now, 2.4) * 0.16], { blink: 0.4, browSad: 1 })),
  eat: clip(2.4, true, (now) => posing([0.1], [0.14, 0, wave(now, 2.4) * 0.06], [0.5, 0.52, 0.06], [0, 0.9], [0.1, 0.68 + wave(now, 2.4, 4) * 0.012, 0.33], { prop: 1, blink: 0.75, laugh: 0.5 }, SEATED, -0.25)),
};
