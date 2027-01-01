import { mix, smooth, TAU } from '../math';
import { BEAST_WARNS } from './beastClips';
import { type Clip, over, type Pose, reach, stillPose, turned } from './pose';
import { blinks, held } from './timing';
import { strides } from './villagerClips';

const GARGOLA_WARNS = 0.7;

const perched = (now: number, seconds: number, gape: number, jet: number, blink: number, shake = 0): Pose => {
  const phase = (now / seconds) * TAU;
  return { ...stillPose(), bones: { head: turned(-gape * 0.16, Math.sin(phase) * 0.12 * (1 - gape), shake), jaw: turned(gape * 0.5 + shake), wings: turned(0, 0, Math.sin(phase * 2) * 0.03) }, faces: { jet, blink } };
};

const gargolaIdle: Clip = { seconds: 2.4, loops: true, at: (now) => perched(now, 2.4, 0, 0, blinks(now, [0.6, 1.7])) };

const gargolaWarning: Clip = {
  seconds: GARGOLA_WARNS,
  loops: false,
  at: (now) => perched(now, GARGOLA_WARNS, smooth(0, 0.5, now) * 0.5, 0, 0, Math.sin(now * TAU * 9) * 0.07 * smooth(0, 0.1, now)),
};

const gargolaSpout: Clip = { seconds: 0.6, loops: true, at: (now) => perched(now, 0.6, 1, 0.94 + Math.sin((now / 0.6) * TAU * 2) * 0.06, 0.4) };

const gargolaBurp: Clip = {
  seconds: 0.9,
  loops: false,
  at: (now) => perched(now, 0.9, held(0.02, 0.5, now, 0.12), 0, smooth(0.45, 0.6, now) * smooth(0.9, 0.78, now)),
};

export const gargolaClips = { idle: gargolaIdle, warning: gargolaWarning, flame: gargolaSpout, burp: gargolaBurp } satisfies Record<string, Clip>;

const LYING = 1.42;
const OFF_THE_GROUND = 0.07;

const umbrella = (up: number, open: number, shake = 0): Pose => ({ ...stillPose(), bones: { root: turned(0, 0, LYING * (1 - up) + shake) }, faces: { open, blink: 1 - open }, shift: [0.26 * (1 - up), OFF_THE_GROUND * (1 - up) + Math.abs(shake) * 0.1, 0] });

const paraugasIdle: Clip = { seconds: 1, loops: true, at: () => umbrella(0, 0) };

const paraugasWarning: Clip = { seconds: 0.6, loops: false, at: (now) => umbrella(smooth(0.1, 0.6, now) * 0.3, 0, Math.sin(now * TAU * 9) * 0.16 * smooth(0, 0.08, now)) };

const paraugasOut: Clip = {
  seconds: 1,
  loops: false,
  at(now) {
    const pop = mix(0.3, 1, smooth(0, 0.16, now)) * smooth(1, 0.8, now);
    return umbrella(pop, smooth(0.02, 0.16, now) * smooth(0.97, 0.8, now), Math.sin(now * TAU * 3) * 0.05 * smooth(0.5, 0.1, now));
  },
};

export const paraugasClips = { idle: paraugasIdle, warning: paraugasWarning, out: paraugasOut } satisfies Record<string, Clip>;

const touring = (now: number, seconds: number, lively: number, wave: number): Pose => {
  const phase = (now / seconds) * TAU;
  const step = (index: number): number => Math.sin(phase * (lively ? 2 : 1) + index * 1.9);
  return {
    ...stillPose(),
    bones: {
      guide: turned(lively * 0.1, 0, step(0) * 0.08 * (0.3 + lively)),
      umbrella: turned(0, 0, Math.sin(phase * 2) * wave),
      ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((index) => [`tourist${index}`, turned(lively * 0.1, step(index) * 0.3 * (1 - lively * 0.7), step(index + 1) * 0.12 * (0.3 + lively))])),
    },
    faces: { blink: blinks(now, [seconds * 0.4]) },
    shift: [0, Math.abs(Math.sin(phase * 2)) * 0.06 * lively, 0],
  };
};

const guiaIdle: Clip = { seconds: 3, loops: true, at: (now) => touring(now, 3, 0, 0.05) };
const guiaWarning: Clip = { seconds: 1, loops: true, at: (now) => touring(now, 1, 0.5, 0.26) };
const guiaRun: Clip = { seconds: 0.6, loops: true, at: (now) => touring(now, 0.6, 1, 0.1) };

export const guiaClips = { idle: guiaIdle, warning: guiaWarning, run: guiaRun } satisfies Record<string, Clip>;

const ON_THE_NECK = [0.33, 0.67, 0.25] as const;

const strumming = (now: number, seconds: number, strokes: number): Pose => {
  const phase = (now / seconds) * TAU;
  const sway = Math.sin(phase);
  return {
    ...stillPose(),
    bones: {
      hips: turned(0, 0, sway * 0.04),
      chest: turned(-0.04, sway * 0.1, 0),
      head: turned(-0.1, sway * 0.2, sway * 0.08),
      back: turned(0.06 + sway * 0.03),
      ...reach('L', ON_THE_NECK),
      ...reach('R', [0.09, 0.56 + Math.sin(phase * strokes) * 0.05, 0.33]),
      ...strides(0, 0, 0),
    },
    faces: { laugh: 0.5, browUp: 0.5, blink: blinks(now, [seconds * 0.4]) },
  };
};

const tunaWarning: Clip = {
  seconds: BEAST_WARNS,
  loops: true,
  at(now) {
    const tuning = Math.sin((now / BEAST_WARNS) * TAU * 3);
    return over(strumming(0, 1, 1), {
      bones: { head: turned(0.16, 0.3, 0.18), ...reach('L', [0.42, 0.72 + tuning * 0.03, 0.24]), ...reach('R', [0.09, 0.56 + tuning * 0.06, 0.33]) },
      faces: { browUp: 1, laugh: 0, blink: 0.5 },
    });
  },
};

const parading = (seconds: number, far: number, lift: number): Clip => ({
  seconds,
  loops: true,
  at(now) {
    const phase = (now / seconds) * TAU;
    const pose = strumming(now, seconds, 2);
    return over(pose, { bones: { chest: turned(0.06), back: turned(0.35 + Math.sin(phase * 2) * 0.12), ...strides(phase, far, lift) }, faces: { laugh: 1 }, shift: [0, Math.abs(Math.cos(phase)) * 0.07, 0] });
  },
});

const tunaSerenade: Clip = {
  seconds: 1.2,
  loops: true,
  at(now) {
    const phase = (now / 1.2) * TAU;
    return over(strumming(now, 1.2, 4), { bones: { chest: turned(-0.2, 0, Math.sin(phase) * 0.14), head: turned(-0.2, 0, Math.sin(phase) * 0.18) }, faces: { laugh: 0.7 + Math.sin(phase * 2) * 0.3, blink: 0.9 } });
  },
};

const tunaBow: Clip = {
  seconds: 2,
  loops: true,
  at(now) {
    const bend = held(0.1, 1.9, now, 0.5);
    return over(strumming(0, 1, 1), { bones: { chest: turned(bend * 0.6), head: turned(bend * 0.2), ...reach('R', [mix(0.3, 0.5, bend), 0.6, 0.12]) }, faces: { laugh: 0.2, blink: bend } });
  },
};

const tunaEat: Clip = {
  seconds: 1.2,
  loops: true,
  at(now) {
    const chew = Math.sin((now / 1.2) * TAU * 3);
    return over(strumming(0, 1, 1), { bones: { head: turned(0.06 + chew * 0.03), ...reach('R', [0.13, 0.83, 0.36]) }, faces: { prop: 1, blink: 0.8, laugh: 0.35 + chew * 0.2 } });
  },
};

export const tunaClips = { idle: { seconds: 3, loops: true, at: (now) => strumming(now, 3, 6) }, warning: tunaWarning, run: parading(0.5, 0.8, 1), bite: tunaSerenade, giveUp: tunaBow, eat: tunaEat, proud: parading(0.8, 0.5, 1.3) } satisfies Record<string, Clip>;
