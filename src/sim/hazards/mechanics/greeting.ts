import { PENALTY } from '../../tuning';
import { always, type Mechanic } from '../mechanic';

const SHAPE = { halfLength: 2.8 };

export const greeting = {
  reach: SHAPE.halfLength,
  isSolid: false,
  isGreeter: true,
  touches: () => false,
  shape: SHAPE,
  variants: {
    greeting: {
      period: 60,
      activeTicks: 60,
      warnTicks: 0,
      jumpable: false,
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle', 'short'],
      penalty: always({ type: 'hold', ticks: PENALTY.stunTicks }),
      costs: {
        easy: { delay: 15, fails: 0 },
        normal: { delay: -3, fails: 0 },
        hard: { delay: -16, fails: 0 },
      },
    },
  },
} satisfies Mechanic;
