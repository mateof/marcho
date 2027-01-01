import { mix, smooth, TAU } from '../math';
import { over, type Pose, reach, turned } from './pose';

export interface Moment {
  seconds: number;
  share: number;
  isStill: boolean;
}

export type Antic = (pose: Pose, moment: Moment) => Pose;

export const ANTIC_IDS = [
  'smelling',
  'drizzled',
  'herbs',
  'stirring',
  'umbrella',
  'sending',
  'serving',
  'squirting',
  'spinning',
  'aiming',
  'puffing',
  'blowing',
  'inked',
  'juggling',
  'eating',
  'gripped',
  'seated',
  'slipping',
  'slapped',
  'slapping',
  'missing',
] as const;
export type AnticId = (typeof ANTIC_IDS)[number];

const swing = (seconds: number, beats: number): number => Math.sin(seconds * TAU * beats);
const arc = (from: number, to: number, share: number): number => Math.sin(Math.PI * Math.min(1, Math.max(0, (share - from) / (to - from))));
const STANDING = { thighL: turned(0), shinL: turned(0), thighR: turned(0), shinR: turned(0), hips: turned(0) };

export const JUGGLES = 2.5;
export const REVERENCE_FROM = 0.62;

export const ANTICS: Record<AnticId, Antic> = {
  smelling: (pose) => over(pose, { bones: { ...reach('R', [0.06, 0.98, 0.36], [1, -0.4, 0]), head: turned(-0.1, 0.35, 0.12) }, faces: { browSad: 0.6, blink: 0.5 } }),

  drizzled: (pose, { seconds, isStill }) => {
    const shiver = isStill ? 0 : swing(seconds, 2.6) * 0.03;
    return over(pose, {
      bones: { chest: turned(0.16, shiver, 0), head: turned(0.06, shiver, 0), ...reach('R', [0.16, 1.38 + shiver, 0.2], [1, 0, 0.1]) },
      faces: { browSad: 1, effort: 0.7, browAngry: 0 },
      stretch: pose.stretch * 0.95,
    });
  },

  herbs: (pose, { seconds, isStill }) => {
    const lean = isStill ? 0 : swing(seconds, 1 / 1.2);
    return over(pose, {
      bones: {
        hips: turned(0.04, 0, lean * 0.16),
        chest: turned(0.02, lean * 0.1, lean * 0.12),
        head: turned(-0.28, -lean * 0.12, -lean * 0.24),
        ...reach('L', [0.5, 0.74 + lean * 0.12, 0.08]),
        ...reach('R', [0.5, 0.74 - lean * 0.12, 0.08]),
      },
      faces: { laugh: 1, browUp: 0.7, browAngry: 0, blink: 0.25 },
    });
  },

  stirring: (pose, { seconds, isStill }) => {
    const stir = isStill ? 0 : seconds * TAU * 0.8;
    return over(pose, {
      bones: { ...reach('R', [0.14 + Math.cos(stir) * 0.05, 0.86, 0.36 + Math.sin(stir) * 0.04], [1, 0.1, -0.2]), ...reach('L', [0.42, 0.86, 0.2]), head: turned(-0.26, Math.cos(stir) * 0.08, 0) },
      faces: { laugh: 0.7, browUp: 0.8, browAngry: 0 },
    });
  },

  umbrella: (pose) => over(pose, { bones: reach('L', [0.16, 0.9, 0.2], [1, -0.4, -0.2]), faces: { laugh: 0.5, browUp: 0.4, browAngry: 0 } }),

  sending: (pose, { share }) => {
    const sent = smooth(0, 0.3, share);
    return over(pose, { bones: { ...reach('R', [0.36, mix(0.6, 1.16, sent), 0.16], [1, 0, -0.2]), head: turned(-0.42, 0, 0) }, faces: { browUp: 1, laugh: 0.6, lookY: 1 } });
  },

  serving: (pose) => over(pose, { bones: { ...reach('L', [0.22, 0.66, 0.36]), ...reach('R', [0.22, 0.66, 0.36]) }, faces: { laugh: 0.8, browUp: 0.7, browAngry: 0 } }),

  squirting: (pose, { share }) => {
    const breath = smooth(0, 0.65, share);
    const blown = smooth(0.7, 0.8, share);
    return over(pose, {
      bones: { ...reach('L', [0.3, 1.24, 0.12], [1, 0, 0]), ...reach('R', [0.3, 1.24, 0.12], [1, 0, 0]), chest: turned(-0.1 * breath + blown * 0.24), head: turned(-0.34) },
      faces: { lookY: 1, wide: breath, laugh: blown },
    });
  },

  spinning: (pose, { seconds, isStill }) =>
    over(pose, { bones: { ...reach('R', [0.34 + (isStill ? 0 : swing(seconds, 3) * 0.02), 1.2, 0.14], [1, 0, 0]), chest: turned(-0.05, -0.25, 0), head: turned(-0.3, 0.2, 0) }, faces: { browAngry: 0.8, laugh: 0.5 } }),

  aiming: (pose, { share }) => {
    const thrown = smooth(0, 0.14, share);
    const back = 1 - smooth(0.2, 0.5, share);
    return over(pose, { bones: { ...reach('R', [0.3, mix(1.14, 0.62, thrown), mix(-0.16, 0.38, thrown)], [1, 0, -0.4]), chest: turned(0.12 * thrown * back, mix(-0.4, 0.45, thrown) * back, 0) }, faces: { effort: 0.8, browAngry: 1 } });
  },

  puffing: (pose, { seconds, share, isStill }) => {
    const shake = isStill ? 0 : swing(seconds, 2.8) * 0.05 * share;
    return over(pose, {
      bones: { chest: turned(-0.18 * share, shake, 0), head: turned(-0.24 - share * 0.1, shake, 0), ...reach('L', [0.3, 0.98, 0.26], [1, 0, 0]), ...reach('R', [0.3, 0.98, 0.26], [1, 0, 0]) },
      faces: { effort: 1, wide: 1, browUp: 1, browAngry: 0 },
      stretch: pose.stretch * (1 + share * 0.06),
    });
  },

  blowing: (pose, { seconds, isStill }) => {
    const push = isStill ? 0 : swing(seconds, 2.6) * 0.03;
    return over(pose, {
      bones: { chest: turned(0.24 + push), head: turned(-0.14), ...reach('L', [0.5, 0.7, -0.12]), ...reach('R', [0.5, 0.7, -0.12]) },
      faces: { scare: 1, laugh: 0, effort: 0, wide: 0.6, browSad: 1, browAngry: 0 },
    });
  },

  inked: (pose, { seconds, isStill }) => {
    const grope = isStill ? 0 : swing(seconds, 1.2);
    return over(pose, {
      bones: { chest: turned(0.06, grope * 0.1, 0), head: turned(-0.1, -grope * 0.22, 0), ...reach('L', [0.24, 0.84 + grope * 0.07, 0.42], [1, 0, 0]), ...reach('R', [0.24, 0.84 - grope * 0.07, 0.42], [1, 0, 0]) },
      faces: { blink: 0.8, browSad: 1, effort: 0.6, browAngry: 0 },
    });
  },

  juggling: (pose, { seconds, isStill }) => {
    const toss = isStill ? 0 : swing(seconds, JUGGLES / 2);
    return over(pose, {
      bones: { chest: turned(0, 0, toss * 0.06), head: turned(-0.12, 0, toss * 0.08), ...reach('L', [0.26, 0.66 - toss * 0.07, 0.34]), ...reach('R', [0.26, 0.66 + toss * 0.07, 0.34]) },
      faces: { scare: 0.7, wide: 1, browUp: 1, browAngry: 0 },
    });
  },

  eating: (pose, { seconds, isStill }) => {
    const chew = isStill ? 0.5 : Math.max(0, swing(seconds, 2.4));
    return over(pose, {
      bones: { head: turned(0, 0, 0.06), ...reach('L', [0.14, 0.86 - chew * 0.03, 0.36], [1, -0.3, 0]), ...reach('R', [0.14, 0.86 - chew * 0.03, 0.36], [1, -0.3, 0]) },
      faces: { effort: 0.4 + chew * 0.6, blink: 0.8, browUp: 0.6, browAngry: 0 },
    });
  },

  gripped: (pose, { seconds, isStill }) => {
    const tug = isStill ? 0 : swing(seconds, 2.4);
    return over(pose, {
      bones: { ...STANDING, chest: turned(-0.08, tug * 0.22, tug * 0.08), head: turned(-0.2, -tug * 0.2, 0), ...reach('L', [0.44, 1.02 + tug * 0.06, 0.12]), ...reach('R', [0.44, 1.02 - tug * 0.06, 0.12]) },
      faces: { wide: 1, scare: 0.8, browUp: 1, browAngry: 0 },
      shift: [0, 0, 0],
      stretch: 1.05 + tug * 0.02,
    });
  },

  seated: (pose, { share, isStill }) => {
    const sat = smooth(0, 0.16, share) * smooth(1, 0.84, share);
    const bump = isStill ? 0 : arc(0.16, 0.4, share) * 0.05;
    return over(pose, {
      bones: {
        hips: turned(0.1 * sat),
        chest: turned(-0.12 * sat),
        head: turned(-0.16 * sat),
        thighL: turned(-1.45 * sat, 0.22 * sat, 0),
        shinL: turned(0.12 * sat),
        thighR: turned(-1.45 * sat, -0.22 * sat, 0),
        shinR: turned(0.12 * sat),
        skirt: turned(-0.7 * sat),
        ...reach('L', [0.4, 0.42, -0.14]),
        ...reach('R', [0.4, 0.42, -0.14]),
      },
      faces: { wide: smooth(0.7, 0.4, share), browUp: 1, scare: smooth(0.6, 0.3, share), laugh: smooth(0.5, 0.75, share), browAngry: 0 },
      shift: [0, -0.27 * sat + bump, 0],
    });
  },

  slipping: (pose, { share, isStill }) => {
    const slid = smooth(REVERENCE_FROM, REVERENCE_FROM - 0.12, share);
    const bow = smooth(REVERENCE_FROM - 0.04, REVERENCE_FROM + 0.14, share);
    if (isStill) return ANTICS.seated(pose, { seconds: 0, share: 0.18 + share * 0.6, isStill });
    return over(pose, {
      bones: {
        ...STANDING,
        root: turned(0, smooth(0, REVERENCE_FROM, share) * TAU * 1, 0),
        hips: turned(-0.2 * slid + bow * 0.3),
        chest: turned(-0.12 * slid + bow * 0.5),
        head: turned(-0.1 + bow * 0.24),
        thighL: turned(-0.95 * slid - bow * 0.3),
        shinL: turned(0.2 * slid),
        thighR: turned(0.2 * slid + bow * 0.35),
        shinR: turned(0.5 * slid + bow * 0.5),
        ...reach('L', [mix(0.5, 0.52, bow), mix(1, 0.7, bow), mix(0.1, -0.14, bow)]),
        ...reach('R', [mix(0.5, 0.12, bow), mix(0.86, 0.6, bow), mix(0.1, 0.32, bow)]),
      },
      faces: { wide: slid, scare: slid, laugh: bow, blink: bow * 0.9, browUp: 1, browAngry: 0 },
      shift: [0, slid * 0.03 - bow * 0.05, 0],
    });
  },

  slapped: (pose, { seconds, share, isStill }) => {
    const jolt = arc(0, 0.22, share);
    const rub = isStill ? 0 : swing(seconds, 2.4) * 0.04;
    const giggle = smooth(0.35, 0.55, share);
    return over(pose, {
      bones: {
        chest: turned(0.1 + jolt * 0.3, 0, 0),
        head: turned(0.06 + jolt * 0.4, 0.12 * giggle, 0.14),
        ...reach('R', [0.31 + rub, 0.98, -0.21], [1, 0, -0.4]),
      },
      faces: { wide: 1 - giggle, browUp: 1, laugh: giggle, blink: giggle * 0.7, browAngry: 0, browSad: 1 - giggle },
    });
  },

  slapping: (pose, { share }) => {
    const down = smooth(0.8, 1, share);
    const wound = smooth(0, 0.3, share);
    return over(pose, {
      bones: {
        chest: turned(-0.12 * wound + down * 0.34, mix(-0.4 * wound, 0.4, down), 0),
        head: turned(-0.2, mix(0.3 * wound, -0.2, down), 0),
        ...reach('R', [mix(0.34, 0.2, down), mix(1.24, 0.84, down), mix(-0.02, 0.42, down)], [1, 0.1, -0.5]),
        ...reach('L', [0.32, 0.72, 0.22]),
      },
      faces: { laugh: 1, browSkew: 1, browAngry: 0, browUp: 0.3 },
    });
  },

  missing: (pose, { share, isStill }) => {
    const whirl = isStill ? 0 : smooth(0, 0.7, share);
    const dazed = smooth(0.6, 0.8, share);
    return over(pose, {
      bones: { root: turned(0, whirl * TAU, 0), chest: turned(0.1, 0, dazed * 0.1), head: turned(-0.1, 0, dazed * -0.16), ...reach('R', [0.52, 0.8, 0.12]), ...reach('L', [0.52, 0.76, 0.06]) },
      faces: { wide: 1, browUp: 1, scare: 1 - dazed, laugh: dazed, browAngry: 0 },
    });
  },
};

export function coveringMuzzle(pose: Pose, hasHands: boolean): Pose {
  if (hasHands) return over(pose, { bones: { ...reach('R', [0.06, 0.98, 0.36], [1, -0.4, 0]), head: turned(-0.05, -0.4, 0) }, faces: { blink: 0.8, browSad: 1 } });
  return over(pose, { bones: { head: turned(0.42, -0.2, -0.2), ears: turned(0.4), jaw: turned(0), legFR: turned(-1.75, 0.3, 0.2) }, faces: { blink: 0.85, browSad: 1, browAngry: 0, tongue: 0 } });
}
