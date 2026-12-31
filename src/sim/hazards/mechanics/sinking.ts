import { PENALTY } from '../../tuning';
import { always, type Mechanic } from '../mechanic';

const SHAPE = { halfLength: 4.6 };

export const sinking = {
  reach: SHAPE.halfLength,
  isSolid: false,
  demands: 'jumping',
  drag: { pace: 0.45, biteTicks: 90 },
  touches: () => false,
  shape: SHAPE,
  variants: {
    sinking: {
      period: 60,
      activeTicks: 60,
      warnTicks: 0,
      jumpable: true,
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle', 'short'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: 0 }),
      costs: {
        easy: { delay: 10, fails: 0 },
        normal: { delay: 7, fails: 0 },
        hard: { delay: 3, fails: 0 },
      },
    },
  },
} satisfies Mechanic;
