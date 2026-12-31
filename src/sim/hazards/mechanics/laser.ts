import { always, type Mechanic, TOUCH_RADIUS } from '../mechanic';

const SHAPE = { halfDepth: 0.06, height: 0.45 };

export const laser = {
  reach: SHAPE.halfDepth + TOUCH_RADIUS,
  isSolid: false,
  shape: SHAPE,
  touches: ({ jumpable }, { height }) => !jumpable || height < SHAPE.height,
  variants: {
    laserLow: {
      period: 156,
      activeTicks: 84,
      warnTicks: 54,
      jumpable: true,
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['middle', 'short'],
      penalty: always({ type: 'reel', to: 'knot' }),
      costs: {
        easy: { delay: 0, fails: 0.4 },
        normal: { delay: 0, fails: 0.19 },
        hard: { delay: 0, fails: 0.02 },
      },
    },
    laserDouble: {
      period: 138,
      activeTicks: 60,
      warnTicks: 54,
      jumpable: false,
      difficulties: ['normal', 'hard'],
      routes: ['short'],
      penalty: { ...always({ type: 'reel', to: 'knot' }), hard: { type: 'reel', to: 'centre' } },
      costs: {
        easy: { delay: 17, fails: 0.29 },
        normal: { delay: 19, fails: 0.16 },
        hard: { delay: 20, fails: 0.04 },
      },
    },
    rope: {
      period: 180,
      activeTicks: 30,
      warnTicks: 54,
      jumpable: true,
      pulses: [
        [0, 30],
        [54, 30],
      ],
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['middle', 'short'],
      penalty: always({ type: 'reel', to: 'knot' }),
      costs: {
        easy: { delay: 0, fails: 0.37 },
        normal: { delay: 0, fails: 0.16 },
        hard: { delay: 0, fails: 0.02 },
      },
    },
  },
} satisfies Mechanic;
