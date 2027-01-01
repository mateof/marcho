import { mix, smooth, TAU } from '../math';
import { FUCO_HANGS } from '../neighbours/fuco';
import { carried, type Clip, over, type Pose, reach, stillPose, turned } from './pose';
import { blinks, held } from './timing';

export const FARRUCO_BREATH = 0.4;
export const FARRUCO_PLAYS = 4;
export const BALBINA_SPINS = 2.8;
export const MONCHO_TURNS = 2.8;
export const CHELO_CALLS = 1.5;
export const CHELO_SHOUTS = 3;
export const REMEDIOS_STEAMS = 0.6;
export const FUCO_CREAKS = 0.9;

const farrucoRest = (seconds: number): Pose => {
  const breath = Math.sin((seconds / 4) * TAU * 2);
  const glance = held(1, 2.6, seconds, 0.3);
  return {
    ...stillPose(),
    bones: {
      chest: turned(-0.05 + breath * 0.02),
      head: turned(-0.14 - breath * 0.015, glance * 0.28, 0),
      ...reach('L', [0.34, 0.66, 0.2 + breath * 0.006], [1, -0.5, -0.4]),
      ...reach('R', [-0.215, 0.57, 0.28], [1, -0.4, -0.3]),
      shinR: turned(0),
      shinL: turned(0),
    },
    faces: { blink: blinks(seconds, [0.8, 2.9]), lookX: glance * 0.6, prop: 0.12 + breath * 0.06, browUp: glance * 0.5 },
  };
};

const farrucoWarning: Clip = {
  seconds: FARRUCO_BREATH,
  loops: false,
  at(now) {
    const inhale = smooth(0, 0.36, now);
    return over(farrucoRest(0), {
      bones: {
        chest: turned(-0.05 - inhale * 0.16),
        head: turned(-0.14 - inhale * 0.12, 0, 0),
        ...reach('L', [mix(0.34, 0.4, inhale), mix(0.66, 0.72, inhale), 0.18], [1, -0.5, -0.4]),
        ...reach('R', [mix(-0.215, -0.26, inhale), 0.57, 0.28], [1, -0.4, -0.3]),
      },
      faces: { prop: 0.12 + inhale * 0.88, browUp: inhale, wide: inhale * 0.7, blink: 0 },
      stretch: 1 + inhale * 0.035,
    });
  },
};

const farrucoPlay: Clip = {
  seconds: FARRUCO_PLAYS / 2,
  loops: true,
  at(now) {
    const beat = (now / (FARRUCO_PLAYS / 2)) * TAU;
    const sway = Math.sin(beat * 2);
    const squeeze = 0.5 + Math.sin(beat * 4) * 0.5;
    const tap = Math.max(0, Math.sin(beat * 4));
    return over(farrucoRest(0), {
      bones: {
        chest: turned(-0.1 + squeeze * 0.05, 0, sway * 0.07),
        head: turned(-0.18, sway * 0.12, -sway * 0.12),
        ...reach('L', [mix(0.4, 0.36, squeeze), mix(0.72, 0.67, squeeze), 0.18], [1, -0.5, -0.4]),
        ...reach('R', [-0.26, 0.56 + Math.sin(beat * 8) * 0.012, 0.28], [1, -0.4, -0.3]),
        shinR: turned(-tap * 0.16),
        shinL: turned(-Math.max(0, -Math.sin(beat * 4)) * 0.1),
      },
      faces: { prop: 1 - squeeze * 0.3, blink: 0.62, browUp: 0.7 + sway * 0.3 },
      stretch: 1 + squeeze * 0.012,
    });
  },
};

export const farrucoClips = { idle: { seconds: 4, loops: true, at: farrucoRest }, warning: farrucoWarning, play: farrucoPlay } satisfies Record<string, Clip>;

const balbinaRest = (seconds: number): Pose => {
  const sway = Math.sin((seconds / 3) * TAU);
  const breath = Math.sin((seconds / 3) * TAU * 2);
  return {
    ...stillPose(),
    bones: {
      root: turned(0),
      hips: turned(0, 0, sway * 0.03),
      chest: turned(-0.04 + breath * 0.015, sway * 0.06, -sway * 0.03),
      head: turned(-0.12, sway * 0.18, sway * 0.05),
      skirt: turned(0, 0, sway * 0.04),
      back: turned(0.04, 0, -sway * 0.07),
      ...reach('L', [0.4, 0.46, 0.09]),
      ...reach('R', [0.4, 0.46, 0.09]),
      thighL: turned(0),
      shinL: turned(0),
      thighR: turned(0),
      shinR: turned(0),
    },
    faces: { blink: blinks(seconds, [0.7, 2.1]), browUp: 0.2, lookX: sway * 0.5 },
  };
};

const armsUp = (rise: number, click: number): Pose['bones'] => ({
  ...reach('L', [mix(0.4, 0.5, rise), mix(0.46, 1.05, rise) + click * 0.012, mix(0.09, 0.06, rise)]),
  ...reach('R', [mix(0.4, 0.5, rise), mix(0.46, 1.05, rise) - click * 0.012, mix(0.09, 0.06, rise)]),
});

const balbinaWarning: Clip = {
  seconds: 0.5,
  loops: false,
  at(now) {
    const rise = smooth(0, 0.18, now);
    const click = Math.sin(now * TAU * 9) * rise;
    const stamp = Math.max(0, Math.sin(now * TAU * 4)) * rise;
    return over(balbinaRest(0), {
      bones: { chest: turned(-0.04 - rise * 0.07), head: turned(-0.12 - rise * 0.08, 0, 0), ...armsUp(rise, click), thighR: turned(-stamp * 0.4), shinR: turned(stamp * 0.6), back: turned(0.04 + stamp * 0.1) },
      faces: { laugh: rise, browUp: rise, blink: 0, prop: rise * 0.18 },
    });
  },
};

const balbinaSpin: Clip = {
  seconds: BALBINA_SPINS,
  loops: false,
  at(now) {
    const share = now / BALBINA_SPINS;
    const whirl = smooth(0, 0.35, now) * smooth(BALBINA_SPINS, BALBINA_SPINS - 0.4, now);
    const angle = (share - (Math.sin(share * TAU) / TAU) * 0.45) * TAU * 2;
    const step = Math.sin(share * TAU * 8);
    return over(balbinaRest(0), {
      bones: {
        root: turned(0, angle, 0),
        chest: turned(-0.11, 0, step * 0.03),
        head: turned(-0.2, 0, step * 0.04),
        skirt: turned(step * 0.05, 0, step * 0.04),
        back: turned(0.04 + whirl * 1.1, whirl * 0.5, 0),
        ...armsUp(1, Math.sin(now * TAU * 9)),
        thighL: turned(-Math.max(0, step) * 0.35),
        shinL: turned(Math.max(0, step) * 0.6),
        thighR: turned(-Math.max(0, -step) * 0.35),
        shinR: turned(Math.max(0, -step) * 0.6),
      },
      faces: { laugh: 1, browUp: 1, blink: whirl * 0.35, prop: 0.18 * (1 - whirl) + whirl },
      shift: [0, Math.abs(step) * 0.03, 0],
    });
  },
};

export const balbinaClips = { idle: { seconds: 3, loops: true, at: balbinaRest }, warning: balbinaWarning, spin: balbinaSpin } satisfies Record<string, Clip>;

const remediosRest = (seconds: number): Pose => {
  const breath = Math.sin((seconds / 4) * TAU * 2);
  const glance = held(0.6, 1.8, seconds, 0.3) - held(2.2, 3.6, seconds, 0.3);
  return {
    ...stillPose(),
    bones: {
      chest: turned(-0.02 + breath * 0.02, glance * 0.08, 0),
      head: turned(-0.12 - breath * 0.012, glance * 0.35, 0),
      ...reach('L', [0.29, 0.72, 0.22], [1, -0.2, -0.4]),
      ...reach('R', [0.29, 0.72, 0.22], [1, -0.2, -0.4]),
    },
    faces: { blink: blinks(seconds, [0.5, 1.9, 3.3]), lookX: glance * 0.7, browUp: 0.2 },
  };
};

const remediosWarning: Clip = {
  seconds: REMEDIOS_STEAMS,
  loops: false,
  at(now) {
    const ready = smooth(0, 0.2, now);
    const shake = Math.sin(now * TAU * 5) * ready;
    return over(remediosRest(0), {
      bones: {
        chest: turned(-0.02 - ready * 0.14),
        head: turned(-0.12 - ready * 0.08, 0, shake * 0.06),
        ...reach('L', [mix(0.29, 0.47, ready), mix(0.72, 0.98, ready), mix(0.22, 0.2, ready) + shake * 0.02], [1, -0.2, -0.4]),
        ...reach('R', [mix(0.29, 0.47, ready), mix(0.72, 0.98, ready), mix(0.22, 0.2, ready) - shake * 0.02], [1, -0.2, -0.4]),
      },
      faces: { laugh: ready, browUp: ready, wide: ready * 0.6, blink: 0, prop: Math.max(0, shake) * 0.03 },
    });
  },
};

const remediosPeel: Clip = {
  seconds: 1,
  loops: false,
  at(now) {
    const push = smooth(0, 0.12, now);
    const quiver = Math.exp(-now * 5) * Math.sin(now * TAU * 6) * push;
    return over(remediosRest(0), {
      bones: {
        chest: turned(-0.02 + push * 0.26 + quiver * 0.03),
        head: turned(-0.12 - push * 0.2, 0, 0.08 * push),
        ...reach('L', [mix(0.29, 0.22, push), mix(0.72, 0.7, push), mix(0.22, 0.31, push)], [1, -0.2, -0.4]),
        ...reach('R', [mix(0.29, 0.22, push), mix(0.72, 0.7, push), mix(0.22, 0.31, push)], [1, -0.2, -0.4]),
      },
      faces: { prop: push * 0.96 + quiver * 0.04, effort: push * smooth(0.45, 0.3, now), laugh: smooth(0.4, 0.55, now), browAngry: push * smooth(0.45, 0.3, now) * 0.6, blink: 0 },
    });
  },
};

export const remediosClips = { idle: { seconds: 4, loops: true, at: remediosRest }, warning: remediosWarning, peel: remediosPeel } satisfies Record<string, Clip>;

const monchoRest = (seconds: number, low = 0): Pose => {
  const sway = Math.sin((seconds / 3) * TAU);
  const breath = Math.sin((seconds / 3) * TAU * 2);
  return {
    ...stillPose(),
    bones: {
      root: turned(0),
      hips: turned(0, 0, -0.03),
      chest: turned(-0.03 + breath * 0.008, 0, 0),
      head: turned(-0.12, -0.12 + sway * 0.2, -0.05),
      ...reach('L', [0.42, mix(0.8, 0.47, low), 0.07], [1, -0.6, -0.4]),
      ...reach('R', [0.385, 0.46, 0.04 + sway * 0.02]),
      thighL: turned(0),
      shinL: turned(0),
      thighR: turned(0),
      shinR: turned(0),
    },
    faces: { blink: blinks(seconds, [0.9, 2.3]), browUp: 0.3, lookX: sway * 0.5, prop: low },
  };
};

const monchoWarning: Clip = {
  seconds: 0.6,
  loops: false,
  at(now) {
    const hears = smooth(0, 0.16, now);
    const hop = Math.sin(smooth(0.02, 0.3, now) * Math.PI);
    return over(monchoRest(0), {
      bones: {
        head: turned(-0.18, mix(-0.12, -0.75, hears), -0.05),
        ...reach('R', [mix(0.385, 0.47, hears), mix(0.46, 1.04, hears), mix(0.04, 0.06, hears)]),
        hips: turned(0, -0.2 * hears, -0.03),
      },
      faces: { wide: hears * 0.8, browUp: 0.3 + hears * 0.7, laugh: smooth(0.2, 0.4, now), lookX: -hears * 0.6, blink: 0 },
      shift: [0, hop * 0.06, 0],
    });
  },
};

const monchoTurn = (low: number): Clip => ({
  seconds: MONCHO_TURNS,
  loops: true,
  at(now) {
    const angle = (now / MONCHO_TURNS) * TAU;
    const step = Math.sin(angle * 6);
    const wave = Math.sin(angle * 5);
    return over(monchoRest(0, low), {
      bones: {
        root: turned(0, -angle, 0),
        chest: turned(-0.05, 0, step * 0.025),
        head: turned(-0.16, -0.3, wave * 0.08),
        ...reach('R', [0.5, 1.02, 0.08 + wave * 0.06]),
        thighL: turned(-Math.max(0, step) * 0.5),
        shinL: turned(Math.max(0, step) * 0.7),
        thighR: turned(-Math.max(0, -step) * 0.5),
        shinR: turned(Math.max(0, -step) * 0.7),
      },
      faces: { laugh: 0.9, browUp: 0.9, blink: 0 },
      shift: [0, Math.abs(step) * 0.025, 0],
    });
  },
});

export const monchoClips = { idle: { seconds: 3, loops: true, at: (seconds) => monchoRest(seconds) }, warning: monchoWarning, turnHigh: monchoTurn(0), turnLow: monchoTurn(1) } satisfies Record<string, Clip>;

const fucoRest = (seconds: number): Pose => {
  const swing = Math.sin((seconds / 4) * TAU);
  const paddle = Math.sin((seconds / 4) * TAU * 4);
  return {
    ...stillPose(),
    bones: {
      root: turned(0, swing * 0.12, swing * 0.03),
      chest: turned(0.05),
      head: turned(0.1, swing * 0.25, 0),
      ...reach('L', [0.36, 0.66, 0.24], [1, -0.2, -0.5]),
      ...reach('R', [0.36, 0.5, 0.18]),
      thighL: turned(-0.55 + paddle * 0.16),
      shinL: turned(0.6 - paddle * 0.1),
      thighR: turned(-0.55 - paddle * 0.16),
      shinR: turned(0.6 + paddle * 0.1),
    },
    faces: { blink: blinks(seconds, [1, 2.7]), lookX: swing * 0.6, taut: 0, tremble: 0 },
    shift: [0, FUCO_HANGS, 0],
  };
};

const fucoWarning: Clip = {
  seconds: FUCO_CREAKS,
  loops: false,
  at(now) {
    const grip = smooth(0, 0.18, now);
    const rattle = Math.sin(now * TAU * 7);
    return over(fucoRest(0), {
      bones: {
        root: turned(grip * -0.06, 0, rattle * grip * 0.025),
        head: turned(0.1 + grip * 0.05, rattle * 0.06 * grip, 0),
        ...reach('L', [mix(0.36, 0.16, grip), mix(0.66, 0.56, grip), mix(0.24, 0.33, grip)], [1, -0.2, -0.5]),
        ...reach('R', [mix(0.36, 0.16, grip), mix(0.5, 0.48, grip), mix(0.18, 0.33, grip)]),
      },
      faces: { tremble: grip * (0.5 + rattle * 0.5), taut: grip * 0.35, wide: grip, browUp: grip, effort: grip, blink: 0 },
      shift: [0, FUCO_HANGS + rattle * grip * 0.01, 0],
    });
  },
};

const fucoTaut: Clip = {
  seconds: 0.5,
  loops: true,
  at(now) {
    const strain = Math.sin((now / 0.5) * TAU);
    return over(fucoRest(0), {
      bones: {
        root: turned(-0.32 + strain * 0.012, 0, 0),
        chest: turned(-0.12),
        head: turned(0.25, 0, strain * 0.02),
        ...reach('L', [0.17, 0.62, 0.29 + strain * 0.006], [1, -0.2, -0.5]),
        ...reach('R', [0.17, 0.54, 0.29 - strain * 0.006]),
        thighL: turned(-1.0),
        shinL: turned(0.75),
        thighR: turned(-1.0),
        shinR: turned(0.75),
      },
      faces: { taut: 1, effort: 1, browAngry: 0.9, blink: 0.1 },
      shift: [0, FUCO_HANGS + 0.05, -0.05],
    });
  },
};

export const fucoClips = { idle: { seconds: 4, loops: true, at: fucoRest }, warning: fucoWarning, taut: fucoTaut } satisfies Record<string, Clip>;

const lowered = (sway: number): Pose['bones'] => carried(reach('L', [0.4, 0.46, 0.07 + sway]), turned(sway * 1.5));

const peliqueiroRest = (seconds: number): Pose => {
  const sway = Math.sin((seconds / 3) * TAU);
  const breath = Math.sin((seconds / 3) * TAU * 2);
  return {
    ...stillPose(),
    bones: {
      hips: turned(0, 0, sway * 0.02),
      chest: turned(-0.06 + breath * 0.015, 0, 0),
      head: turned(-0.05, sway * 0.22, 0),
      skirt: turned(0, 0, sway * 0.05),
      ...lowered(0),
      ...reach('R', [0.29, 0.52, 0.07], [1, 0, -0.5]),
      thighL: turned(0),
      shinL: turned(0),
      thighR: turned(0),
      shinR: turned(0),
    },
    faces: { blink: blinks(seconds, [0.8, 2.2]), lookX: sway * 0.4 },
  };
};

export const strides = (phase: number, reachOut: number, lift: number): Pose['bones'] => ({
  thighL: turned(-Math.sin(phase) * reachOut - lift * 0.3),
  shinL: turned(Math.max(0, Math.cos(phase)) * lift + 0.1),
  thighR: turned(Math.sin(phase) * reachOut - lift * 0.3),
  shinR: turned(Math.max(0, -Math.cos(phase)) * lift + 0.1),
});

const peliqueiroWarning: Clip = {
  seconds: 1,
  loops: true,
  at(now) {
    const phase = now * TAU * 2;
    const hop = Math.abs(Math.sin(phase));
    return over(peliqueiroRest(0), {
      bones: {
        hips: turned(0, Math.sin(phase) * 0.14, 0),
        chest: turned(-0.1, -Math.sin(phase) * 0.2, 0),
        head: turned(-0.08, 0, Math.sin(phase) * 0.06),
        skirt: turned(-hop * 0.3, 0, Math.sin(phase) * 0.35),
        ...reach('R', [0.46, 0.94, 0.12 + Math.sin(phase) * 0.04]),
        ...strides(phase, 0.12, 0.7),
      },
      faces: { browUp: 1, wide: 0.4, blink: 0 },
      shift: [0, hop * 0.07, 0],
    });
  },
};

const peliqueiroRun: Clip = {
  seconds: 0.5,
  loops: true,
  at(now) {
    const phase = (now / 0.5) * TAU;
    const bounce = Math.abs(Math.cos(phase));
    return over(peliqueiroRest(0), {
      bones: {
        hips: turned(0.06, Math.sin(phase) * 0.12, 0),
        chest: turned(0.1, -Math.sin(phase) * 0.18, 0),
        head: turned(-0.2, 0, Math.sin(phase) * 0.04),
        skirt: turned(0.25 - bounce * 0.35, 0, Math.sin(phase) * 0.2),
        ...lowered(Math.sin(phase) * 0.05),
        ...reach('R', [0.36, 0.56, 0.1 - Math.sin(phase) * 0.16]),
        ...strides(phase, 0.85, 1.1),
      },
      faces: { browUp: 0.6, blink: 0 },
      shift: [0, bounce * 0.07, 0],
    });
  },
};

const peliqueiroBow: Clip = {
  seconds: 1.8,
  loops: false,
  at(now) {
    const bend = held(0.05, 1.75, now, 0.4);
    return over(peliqueiroRest(0), {
      bones: {
        hips: turned(bend * 0.25),
        chest: turned(-0.06 + bend * 0.62),
        head: turned(-0.05 + bend * 0.2, 0, 0),
        skirt: turned(-bend * 0.2),
        ...reach('R', [mix(0.29, 0.5, bend), mix(0.52, 0.72, bend), mix(0.07, 0.14, bend)], [1, 0, -0.5]),
        thighR: turned(bend * 0.1),
        thighL: turned(-bend * 0.38),
        shinL: turned(0),
        shinR: turned(0),
      },
      faces: { blink: bend, browUp: bend * 0.5 },
    });
  },
};

export const peliqueiroClips = { idle: { seconds: 3, loops: true, at: peliqueiroRest }, warning: peliqueiroWarning, run: peliqueiroRun, bow: peliqueiroBow } satisfies Record<string, Clip>;

const cheloRest = (seconds: number): Pose => {
  const sway = Math.sin((seconds / 3) * TAU);
  const motor = Math.sin((seconds / 3) * TAU * 24);
  return {
    ...stillPose(),
    bones: { body: turned(motor * 0.004, 0, sway * 0.008), head: turned(0.02, sway * 0.3, 0), arm: turned(0, 0, sway * 0.04), horn: turned(0), fish: turned(0, sway * 0.06, 0), wheelsFront: turned(0), wheelsBack: turned(0) },
    faces: { blink: blinks(seconds, [0.6, 2]), lookX: sway * 0.6, browUp: 0.2 },
    stretch: 1 + motor * 0.003,
  };
};

const cheloWarning: Clip = {
  seconds: CHELO_CALLS,
  loops: true,
  at(now) {
    const share = now / CHELO_CALLS;
    const shout = Math.max(0, Math.sin(share * TAU * CHELO_SHOUTS)) ** 0.8;
    const wave = Math.sin(share * TAU * CHELO_SHOUTS);
    return over(cheloRest(0), {
      bones: { body: turned(-shout * 0.025, 0, wave * 0.02), head: turned(-0.08 * shout, 0, wave * 0.1), arm: turned(0, 0, wave * 0.28), horn: turned(-shout * 0.14, 0, 0), fish: turned(0, wave * 0.22, 0) },
      faces: { call: shout, laugh: 0.35 + shout * 0.65, browUp: 1, blink: 0 },
      stretch: 1 + shout * 0.03,
    });
  },
};

const cheloDrive: Clip = {
  seconds: 1,
  loops: true,
  at(now) {
    const roll = now * TAU * 2;
    const bump = Math.sin(now * TAU * 4);
    return over(cheloRest(0), {
      bones: { body: turned(bump * 0.015, 0, Math.sin(roll) * 0.018), head: turned(-bump * 0.03, Math.sin(now * TAU) * 0.15, 0), arm: turned(0, 0, Math.sin(roll) * 0.12), horn: turned(bump * 0.03), fish: turned(0, Math.sin(roll) * 0.16, 0), wheelsFront: turned(roll), wheelsBack: turned(roll) },
      faces: { laugh: 0.6, browUp: 0.5, blink: 0 },
      stretch: 1 + bump * 0.012,
    });
  },
};

export const cheloClips = { idle: { seconds: 3, loops: true, at: cheloRest }, warning: cheloWarning, drive: cheloDrive } satisfies Record<string, Clip>;
