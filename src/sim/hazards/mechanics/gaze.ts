import { PENALTY } from '../../tuning';
import { always, type Mechanic } from '../mechanic';

const OPENING_TURN = 9 / 210;
const SHAPE = { halfLength: 3.2 };

export const gaze = {
  reach: SHAPE.halfLength,
  isSolid: false,
  demands: 'stillness',
  touches: (_, { turn, isMoving }) => isMoving && turn >= OPENING_TURN,
  shape: SHAPE,
  variants: {
    gaze: {
      period: 210,
      activeTicks: 72,
      warnTicks: 42,
      jumpable: false,
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle', 'short'],
      penalty: always({ type: 'hold', ticks: PENALTY.stunTicks }),
      costs: {
        easy: { delay: 59, fails: 0 },
        normal: { delay: 56, fails: 0 },
        hard: { delay: 48, fails: 0 },
      },
    },
  },
} satisfies Mechanic;
