import { always, type Mechanic, TOUCH_RADIUS } from '../mechanic';

const SHAPE = { halfDepth: 0.8 };

export const fire = {
  reach: SHAPE.halfDepth + TOUCH_RADIUS,
  isSolid: false,
  shape: SHAPE,
  touches: () => true,
  variants: {
    fire: {
      period: 162,
      activeTicks: 72,
      warnTicks: 42,
      jumpable: false,
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['middle', 'short'],
      penalty: always({ type: 'reel', to: 'knot' }),
      costs: {
        easy: { delay: 30, fails: 0.39 },
        normal: { delay: 32, fails: 0.17 },
        hard: { delay: 32, fails: 0.03 },
      },
    },
    fireLong: {
      period: 162,
      activeTicks: 90,
      warnTicks: 42,
      jumpable: false,
      difficulties: ['hard'],
      routes: ['short'],
      penalty: always({ type: 'reel', to: 'knot' }),
      costs: {
        easy: { delay: 41, fails: 0.48 },
        normal: { delay: 44, fails: 0.22 },
        hard: { delay: 45, fails: 0.03 },
      },
    },
  },
} satisfies Mechanic;
