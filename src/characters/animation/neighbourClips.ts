import { mix, smooth } from '../math';
import { carried, type Clip, over, type Pose, reach, stillPose, TAU, turned } from './pose';
import { blinks, held } from './timing';

export const HERMINIA_CLIPS = ['idle', 'stop', 'pat'] as const;
export const QUICO_CLIPS = ['idle', 'sure', 'doubt', 'cheer'] as const;
export type HerminiaClip = (typeof HERMINIA_CLIPS)[number];
export type QuicoClip = (typeof QUICO_CLIPS)[number];

const herminiaRest = (seconds: number): Pose => {
  const breath = Math.sin((seconds / 4) * TAU * 2);
  const glance = held(0.8, 2.4, seconds, 0.3);
  const tap = Math.max(0, Math.sin(seconds * TAU * 1.5)) * held(2.4, 3.8, seconds, 0.2);
  return {
    ...stillPose(),
    bones: {
      chest: turned(-0.03 + breath * 0.02),
      head: turned(-0.17 - breath * 0.015, glance * 0.3, -glance * 0.09),
      ...carried(reach('L', [0.37, 0.457, 0.18]), turned(0)),
      ...reach('R', [0.17, 0.53, 0.25], [1, -0.4, -0.3]),
      shinR: turned(-tap * 0.13),
    },
    faces: { blink: blinks(seconds, [0.75, 2.5, 3.4]), lookX: glance * 0.8, browSkew: 0.25 + glance * 0.6 },
  };
};

const herminiaIdle: Clip = { seconds: 4, loops: true, at: herminiaRest };

const herminiaStop: Clip = {
  seconds: 1.6,
  loops: true,
  at(now) {
    const barrier = held(0.05, 1.5, now, 0.16);
    const thump = Math.exp(-(((now - 0.24) / 0.07) ** 2));
    const nod = Math.sin(now * TAU * 1.6) * held(0.5, 1.3, now, 0.15);
    return over(herminiaRest(0), {
      bones: {
        chest: turned(-0.03 + barrier * 0.1, -0.16 * barrier, 0),
        head: turned(-0.17 + nod * 0.05, 0.12 * barrier, -0.12 * barrier),
        ...carried(reach('L', [mix(0.37, 0.3, barrier), mix(0.457, 0.68, barrier) - thump * 0.03, mix(0.18, 0.33, barrier)], [1, -0.6, -0.2]), turned(-1.42 * barrier + thump * 0.12, -0.25 * barrier, 0)),
        ...reach('R', [mix(0.17, 0.27, barrier), mix(0.53, 0.55, barrier), mix(0.25, 0.08, barrier)], [1, -0.3, -0.3]),
      },
      faces: { browAngry: barrier * 0.3, browSkew: 0.25 + barrier * 0.75, laugh: held(0.45, 1.35, now, 0.1) * (0.35 + Math.abs(nod) * 0.4), wide: barrier * 0.4, blink: 0 },
    });
  },
};

const herminiaPat: Clip = {
  seconds: 1.4,
  loops: true,
  at(now) {
    const ready = held(0.02, 0.42, now, 0.16);
    const slap = smooth(0.34, 0.44, now) * smooth(0.85, 0.6, now);
    const glad = held(0.2, 1.3, now, 0.15);
    return over(herminiaRest(0), {
      bones: {
        chest: turned(-0.03 + slap * 0.15 - ready * 0.07, 0.3 * slap - 0.25 * ready, 0),
        head: turned(-0.17 - glad * 0.06, 0, 0.13 * glad),
        ...reach('R', [mix(0.17, 0.43, ready) + slap * 0.03, mix(0.53, 0.83, ready) + slap * 0.12, mix(0.25, 0.08, ready) + slap * 0.15], [1, -0.4, -0.4]),
      },
      faces: { laugh: glad, blink: glad * 0.6, browUp: glad * 0.7, browSkew: 0.25 * (1 - glad) },
    });
  },
};

export const herminiaClips: Record<HerminiaClip, Clip> = { idle: herminiaIdle, stop: herminiaStop, pat: herminiaPat };

const quicoRest = (seconds: number): Pose => {
  const breath = Math.sin((seconds / 3) * TAU * 2);
  const sway = Math.sin((seconds / 3) * TAU);
  return {
    ...stillPose(),
    bones: {
      hips: turned(0, 0, sway * 0.025),
      chest: turned(-0.05 + breath * 0.02, sway * 0.05, -sway * 0.02),
      head: turned(-0.17, sway * 0.16, sway * 0.04),
      ...reach('L', [0.33, 0.45 + breath * 0.008, 0.08]),
      ...reach('R', [0.33, 0.45 + breath * 0.008, 0.08]),
    },
    faces: { blink: blinks(seconds, [0.6, 2.2]), browUp: 0.3, lookX: sway * 0.5 },
    stretch: 1 + breath * 0.008,
  };
};

const quicoIdle: Clip = { seconds: 3, loops: true, at: quicoRest };

const quicoSure: Clip = {
  seconds: 2,
  loops: true,
  at(now) {
    const point = held(0.05, 1.9, now, 0.14);
    const insist = Math.sin(now * TAU * 3) * held(0.5, 1.5, now, 0.1);
    return over(quicoRest(0), {
      bones: {
        hips: turned(0, 0, 0.05 * point),
        chest: turned(-0.05 - 0.13 * point, -0.1 * point, 0),
        head: turned(-0.17 - 0.05 * point + insist * 0.05, -0.3 * point, 0),
        ...reach('R', [mix(0.33, 0.58, point), mix(0.45, 0.86, point) + insist * 0.012, mix(0.08, 0.12, point)]),
        ...reach('L', [mix(0.33, 0.235, point), mix(0.45, 0.52, point), mix(0.08, 0.06, point)], [1, 0, -0.5]),
      },
      faces: { laugh: point, browUp: point * 0.9, lookX: -0.7 * point, blink: 0 },
      stretch: 1 + 0.03 * point,
    });
  },
};

const quicoDoubt: Clip = {
  seconds: 2.4,
  loops: true,
  at(now) {
    const unsure = held(0.05, 2.3, now, 0.25);
    const scratch = Math.sin(now * TAU * 4) * held(0.35, 2, now, 0.15);
    const drift = Math.sin(now * TAU * 0.8) * unsure;
    return over(quicoRest(0), {
      bones: {
        hips: turned(0, 0, -0.05 * unsure),
        chest: turned(-0.05 + 0.13 * unsure, 0.06 * unsure, 0.05 * unsure),
        head: turned(-0.17 + 0.08 * unsure, 0.16 * unsure, 0.2 * unsure),
        ...reach('L', [mix(0.33, 0.385, unsure) + scratch * 0.012, mix(0.45, 1.0, unsure) + scratch * 0.022, mix(0.08, -0.04, unsure)]),
        ...reach('R', [mix(0.33, 0.37, unsure), mix(0.45, 0.6, unsure) + drift * 0.03, mix(0.08, 0.22, unsure)], [1, 0.6, -0.4]),
        thighR: turned(-0.12 * unsure, 0, 0.05 * unsure),
        shinR: turned(0.2 * unsure),
      },
      faces: { dizzy: unsure, browSkew: unsure, browSad: unsure * 0.6, lookX: drift * 0.9, lookY: unsure * 0.6, browUp: 0, blink: 0 },
      stretch: 1 - 0.03 * unsure,
    });
  },
};

const quicoCheer: Clip = {
  seconds: 1.8,
  loops: true,
  at(now) {
    const joy = held(0.02, 1.75, now, 0.18);
    const leap = Math.abs(Math.sin((now / 1.8) * Math.PI * 3)) * joy;
    const wave = Math.sin((now / 1.8) * TAU * 3) * joy;
    return over(quicoRest(0), {
      bones: {
        chest: turned(-0.05 - 0.1 * joy, 0, wave * 0.05),
        head: turned(-0.17 - 0.1 * joy, 0, wave * 0.07),
        ...carried(reach('L', [mix(0.33, 0.45, joy), mix(0.45, 1.02, joy), mix(0.08, 0.1, joy)]), turned(0, 0, wave * 0.12)),
        ...reach('R', [mix(0.33, 0.47, joy), mix(0.45, 0.98, joy) + wave * 0.03, mix(0.08, 0.1, joy)]),
        thighL: turned(-0.55 * leap),
        shinL: turned(0.9 * leap),
        thighR: turned(-0.3 * leap),
        shinR: turned(0.9 * leap),
      },
      faces: { laugh: joy, blink: joy * 0.12, browUp: joy, prop: smooth(0, 0.16, now) * smooth(1.8, 1.64, now), lookX: 0 },
      shift: [0, leap * 0.11, 0],
      stretch: 1 + leap * 0.03 - (1 - leap) * joy * 0.03,
    });
  },
};

export const quicoClips: Record<QuicoClip, Clip> = { idle: quicoIdle, sure: quicoSure, doubt: quicoDoubt, cheer: quicoCheer };
