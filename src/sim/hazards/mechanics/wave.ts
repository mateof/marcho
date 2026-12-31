import { PENALTY } from '../../tuning';
import { always, type Mechanic, TOUCH_RADIUS } from '../mechanic';

const PERIOD = 216;
const SPEED = 0.13;
const SHAPE = { halfLength: 3.2, halfDepth: 0.5 };

export const wave = {
  reach: SHAPE.halfLength,
  isSolid: false,
  bodyAt: (turn) => Math.min(turn * PERIOD * SPEED - SHAPE.halfLength, SHAPE.halfLength),
  touches: (_, { turn, along }) =>
    Math.abs(along - (turn * PERIOD * SPEED - SHAPE.halfLength)) < SHAPE.halfDepth + TOUCH_RADIUS,
  shape: SHAPE,
  variants: {
    wave: {
      period: PERIOD,
      activeTicks: 50,
      warnTicks: 72,
      jumpable: false,
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle', 'short'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: PENALTY.pushSpeed, pushes: 'along' }),
      costs: {
        easy: { delay: 1, fails: 0.06 },
        normal: { delay: 2, fails: 0.05 },
        hard: { delay: 3, fails: 0.01 },
      },
    },
  },
} satisfies Mechanic;
