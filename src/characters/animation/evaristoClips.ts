import { mix, smooth, TAU } from '../math';
import { BEAST_WARNS } from './beastClips';
import { carried, type Clip, over, type Pose, reach, stillPose, turned } from './pose';
import { blinks, held } from './timing';
import { strides } from './villagerClips';

export const PARROT_SQUAWKS = 2;

const withCase = (across: number, height: number, ahead: number, turn: number): Pose['bones'] => carried(reach('L', [across, height, ahead]), turned(0, turn, 0));

const evaristoRest = (seconds: number): Pose => {
  const sway = Math.sin((seconds / 4) * TAU);
  const breath = Math.sin((seconds / 4) * TAU * 2);
  return {
    ...stillPose(),
    bones: {
      hips: turned(0, 0, sway * 0.02),
      chest: turned(-0.05 + breath * 0.012, 0, 0),
      head: turned(-0.08, sway * 0.2, 0),
      ...withCase(0.39, 0.47, 0.03, 0),
      lid: turned(0),
      ...reach('R', [0.29, 0.53, 0.07], [1, 0, -0.5]),
      thighL: turned(0),
      shinL: turned(0),
      thighR: turned(0),
      shinR: turned(0),
      parrot: turned(0, -sway * 0.5, breath * 0.06),
    },
    faces: { flap: 0, blink: blinks(seconds, [0.9, 2.8]), lookX: sway * 0.4, browUp: 0.2, prop: 0 },
  };
};

const evaristoWarning: Clip = {
  seconds: BEAST_WARNS,
  loops: false,
  at(now) {
    const opens = smooth(0.04, 0.34, now);
    const squawk = Math.max(0, Math.sin((now / BEAST_WARNS) * TAU * PARROT_SQUAWKS));
    return over(evaristoRest(0), {
      bones: {
        chest: turned(-0.05 - opens * 0.08, opens * -0.12, 0),
        head: turned(-0.08 - opens * 0.14, 0, 0),
        ...withCase(mix(0.39, 0.44, opens), mix(0.47, 0.72, opens), mix(0.03, 0.2, opens), opens * -0.9),
        lid: turned(0, 0, opens * -1.8),
        ...reach('R', [mix(0.29, 0.5, opens), mix(0.53, 0.98, opens), mix(0.07, 0.12, opens)]),
        parrot: turned(-squawk * 0.25, 0, 0),
      },
      faces: { flap: smooth(0, 0.1, now) * (0.4 + squawk * 0.6), laugh: opens, browUp: opens, wide: opens * 0.4, blink: 0 },
      shift: [0, squawk * 0.03, 0],
    });
  },
};

const evaristoRun: Clip = {
  seconds: 0.5,
  loops: true,
  at(now) {
    const phase = (now / 0.5) * TAU;
    const bounce = Math.abs(Math.cos(phase));
    return over(evaristoRest(0), {
      bones: {
        hips: turned(0.05, Math.sin(phase) * 0.1, 0),
        chest: turned(0.12, -Math.sin(phase) * 0.14, 0),
        head: turned(-0.2, 0, Math.sin(phase) * 0.04),
        ...withCase(0.45, 0.56, -0.08 + Math.sin(phase) * 0.07, Math.sin(phase) * 0.2),
        ...reach('R', [0.36, 0.86 + Math.sin(phase * 2) * 0.05, 0.3]),
        ...strides(phase, 0.8, 1),
        parrot: turned(0.3 - bounce * 0.25, 0, Math.sin(phase) * 0.1),
      },
      faces: { flap: 0.6 + Math.sin(phase * 2) * 0.4, laugh: 0.8, browUp: 0.8, blink: 0 },
      shift: [0, bounce * 0.06, 0],
    });
  },
};

const evaristoGiveUp: Clip = {
  seconds: 2.4,
  loops: true,
  at(now) {
    const phase = (now / 2.4) * TAU;
    const wave = Math.sin(phase * 4);
    return over(evaristoRest(0), {
      bones: {
        chest: turned(0.02, 0, 0),
        head: turned(0.04, 0.16 + Math.sin(phase) * 0.12, 0.08),
        ...reach('R', [0.48 + wave * 0.03, 0.92, 0.12]),
        parrot: turned(0, Math.sin(phase) * 0.6, 0),
      },
      faces: { browSad: 0.8, blink: blinks(now, [0.7, 1.9]), browUp: 0 },
    });
  },
};

const evaristoEat: Clip = {
  seconds: 2.4,
  loops: true,
  at(now) {
    const phase = (now / 2.4) * TAU;
    const chew = Math.sin(phase * 5);
    const bite = held(0.15, 1.5, now, 0.3);
    return over(evaristoRest(0), {
      bones: {
        chest: turned(-0.02 + chew * 0.012, 0, 0),
        head: turned(-0.04 + bite * 0.14 + chew * 0.03, bite * -0.1, Math.sin(phase) * 0.06),
        ...reach('R', [mix(0.24, 0.12, bite), mix(0.74, 0.84, bite), 0.34]),
        parrot: turned(0.35 * bite, -0.5 * bite, 0),
      },
      faces: { flap: Math.max(0, Math.sin(phase * 4)) * 0.3, prop: 1, blink: 0.75, browUp: 0.8, laugh: 0.35 + chew * 0.2 },
    });
  },
};

export const evaristoClips = { idle: { seconds: 4, loops: true, at: evaristoRest }, warning: evaristoWarning, run: evaristoRun, giveUp: evaristoGiveUp, eat: evaristoEat } satisfies Record<string, Clip>;
