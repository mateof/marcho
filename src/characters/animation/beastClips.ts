import { smooth } from '../math';
import { type Clip, over, type Pose, stillPose, TAU, turned } from './pose';
import { blinks, held } from './timing';

export const BEAST_WARNS = 0.8;
export const BARKS = 2;
export const XABARIL_UNRAVELS = 1.3;

const wag = (phase: number, wide: number, lift = 0): Pose['bones'] => ({ tail: turned(lift, 0, Math.sin(phase) * wide) });

const legs = (frontLeft: number, frontRight: number, backLeft: number, backRight: number): Pose['bones'] => ({ legFL: turned(frontLeft), legFR: turned(frontRight), legBL: turned(backLeft), legBR: turned(backRight) });

const beastRest = (seconds: number): Pose => {
  const breath = Math.sin((seconds / 3) * TAU * 2);
  const glance = held(0.4, 1.4, seconds, 0.25) - held(1.7, 2.8, seconds, 0.25);
  return {
    ...stillPose(),
    bones: {
      body: turned(0),
      head: turned(-0.05 + breath * 0.02, glance * 0.4, glance * 0.08),
      jaw: turned(0.02),
      ears: turned(breath * 0.03, 0, 0),
      ...wag(seconds * TAU, 0.3),
      ...legs(0, 0, 0, 0),
    },
    faces: { blink: blinks(seconds, [0.9, 2.3]), lookX: glance * 0.8, browUp: 0.2 },
    stretch: 1 + breath * 0.008,
  };
};

const gallop = (seconds: number, reach: number, pitch: number): Clip => ({
  seconds,
  loops: true,
  at(now) {
    const phase = (now / seconds) * TAU;
    const swing = Math.sin(phase);
    const air = Math.max(0, Math.cos(phase));
    return over(beastRest(0), {
      bones: {
        body: turned(swing * pitch),
        head: turned(-0.12 - swing * pitch * 0.8, 0, Math.sin(phase) * 0.03),
        jaw: turned(0.3 + air * 0.12),
        ears: turned(-0.35 - air * 0.25),
        ...wag(phase, 0.35, -0.3),
        ...legs(-swing * reach, -Math.sin(phase + 0.5) * reach, swing * reach, Math.sin(phase + 0.5) * reach),
      },
      faces: { tongue: 1, browAngry: 0.45, blink: 0 },
      shift: [0, air * 0.09, 0],
      stretch: 1 + air * 0.03,
    });
  },
});

const bite: Clip = {
  seconds: 0.6,
  loops: true,
  at(now) {
    const phase = (now / 0.6) * TAU;
    const tug = Math.sin(phase * 2);
    return over(beastRest(0), {
      bones: {
        body: turned(0.16 + tug * 0.03, Math.sin(phase) * 0.05, 0),
        head: turned(0.12, Math.sin(phase) * 0.34, Math.sin(phase) * 0.2),
        jaw: turned(0.12),
        ears: turned(-0.4),
        ...wag(phase * 2, 0.6, -0.2),
        ...legs(-0.62, -0.5, -0.32 - tug * 0.08, -0.4 + tug * 0.08),
      },
      faces: { browAngry: 1, wide: 0.3, blink: 0, tongue: 0 },
      shift: [0, -0.01, tug * 0.03],
    });
  },
};

const dogWarning: Clip = {
  seconds: BEAST_WARNS,
  loops: true,
  at(now) {
    const phase = (now / BEAST_WARNS) * TAU;
    const bark = Math.max(0, Math.sin(phase * BARKS));
    return over(beastRest(0), {
      bones: {
        body: turned(-bark * 0.2),
        head: turned(-0.15 - bark * 0.25, 0, 0),
        jaw: turned(0.05 + bark * 0.62),
        ears: turned(-bark * 0.3),
        ...wag(phase * 4, 0.75, 0.1),
        ...legs(-bark * 0.35, -bark * 0.25, bark * 0.1, bark * 0.1),
      },
      faces: { browAngry: 0.5, wide: 0.5, blink: 0 },
      shift: [0, bark * 0.12, 0],
      stretch: 1 + bark * 0.03,
    });
  },
};

const seated = (seconds: number, loop: number): Pose =>
  over(beastRest(0), {
    bones: {
      body: turned(-0.62),
      head: turned(0.48 + Math.sin((seconds / loop) * TAU * 2) * 0.03, 0, Math.sin((seconds / loop) * TAU) * 0.18),
      jaw: turned(0.34),
      ears: turned(0.05),
      ...wag((seconds / loop) * TAU * 6, 0.8, -0.55),
      ...legs(0.62, 0.62, -0.64, -0.64),
    },
    faces: { tongue: 1, browUp: 1, blink: blinks(seconds, [loop * 0.35, loop * 0.8]) },
    shift: [0, -0.13, 0],
  });

const dogGiveUp: Clip = { seconds: 2, loops: true, at: (now) => seated(now, 2) };

const dogEat: Clip = {
  seconds: 1.2,
  loops: true,
  at(now) {
    const phase = (now / 1.2) * TAU;
    const chew = Math.max(0, Math.sin(phase * 4));
    return over(beastRest(0), {
      bones: {
        body: turned(0.2),
        head: turned(0.85 + Math.sin(phase * 2) * 0.05, Math.sin(phase) * 0.1, 0),
        jaw: turned(0.05 + chew * 0.35),
        ears: turned(0.1 + chew * 0.05),
        ...wag(phase * 3, 0.75, 0),
        ...legs(-0.55, 0.1, -0.2, -0.2),
      },
      faces: { meal: 1, blink: 0.75, browUp: 1 },
      shift: [0, 0.01, 0],
    });
  },
};

const dogProud: Clip = {
  seconds: 0.64,
  loops: true,
  at(now) {
    const phase = (now / 0.64) * TAU;
    const step = Math.sin(phase);
    return over(beastRest(0), {
      bones: {
        body: turned(-0.05, 0, step * 0.03),
        head: turned(-0.22, 0, step * 0.08),
        jaw: turned(0.12),
        ears: turned(0.05),
        ...wag(phase, 0.55, 0.2),
        ...legs(-step * 0.55, step * 0.55, step * 0.5, -step * 0.5),
      },
      faces: { cloth: 1, blink: 0.55, browUp: 1 },
      shift: [0, Math.abs(Math.cos(phase)) * 0.045, 0],
    });
  },
};

export const dogClips = { idle: { seconds: 3, loops: true, at: beastRest }, warning: dogWarning, run: gallop(0.42, 0.95, 0.16), bite, giveUp: dogGiveUp, eat: dogEat, proud: dogProud } satisfies Record<string, Clip>;

const boarWarning: Clip = {
  seconds: BEAST_WARNS,
  loops: true,
  at(now) {
    const phase = (now / BEAST_WARNS) * TAU;
    const scrape = Math.sin(phase * 2);
    const snort = Math.max(0, Math.sin(phase * 2 + 1));
    return over(beastRest(0), {
      bones: { body: turned(0.09), head: turned(0.22 - snort * 0.12, 0, Math.sin(phase) * 0.06), jaw: turned(0.1 + snort * 0.2), ears: turned(-0.35), ...wag(phase * 2, 0.5), ...legs(-0.25 + scrape * 0.5, 0, 0.12, 0.12) },
      faces: { browAngry: 1, glasses: 0.12 + snort * 0.1, blink: 0 },
      stretch: 1 + snort * 0.02,
    });
  },
};

const boarGiveUp: Clip = {
  seconds: 2.4,
  loops: true,
  at(now) {
    const phase = (now / 2.4) * TAU;
    return over(beastRest(0), {
      bones: { body: turned(-0.4), head: turned(0.4 + Math.sin(phase * 2) * 0.03, 0.28 + Math.sin(phase) * 0.12, 0.16), jaw: turned(0.05), ears: turned(0.35), ...wag(phase * 2, 0.3, 0.3), ...legs(0.4, 0.4, -0.79, -0.79) },
      faces: { glasses: 1, browSad: 1, lookX: Math.sin(phase) * 0.8, lookY: 0.7, blink: blinks(now, [0.6, 1.9]) },
      shift: [0, -0.13, 0],
    });
  },
};

const boarUnravel: Clip = {
  seconds: XABARIL_UNRAVELS,
  loops: false,
  at(now) {
    const melt = smooth(0.3, 1.1, now);
    const wobble = Math.sin(now * TAU * 3) * smooth(0, 0.15, now) * (1 - melt);
    return over(beastRest(0), {
      bones: { body: turned(0, 0, wobble * 0.12 * (1 - melt)), head: turned(-0.2 * (1 - melt), wobble * 0.3, 0), jaw: turned(0.4 * (1 - melt)), ...legs(wobble * 0.3, -wobble * 0.3, wobble * 0.2, -wobble * 0.2) },
      faces: { gone: melt, wide: smooth(0, 0.15, now), browSad: smooth(0, 0.2, now), glasses: smooth(0, 0.2, now) * 0.6, blink: 0 },
    });
  },
};

export const xabarilClips = { idle: { seconds: 3, loops: true, at: beastRest }, warning: boarWarning, run: gallop(0.4, 0.8, 0.12), bite, giveUp: boarGiveUp, unravel: boarUnravel } satisfies Record<string, Clip>;
