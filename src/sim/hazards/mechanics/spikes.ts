import { PENALTY } from '../../tuning';
import { always, type Mechanic, TOUCH_RADIUS } from '../mechanic';

const SHAPE = { halfDepth: 0.4, height: 0.35 };

export const spikes = {
  reach: SHAPE.halfDepth + TOUCH_RADIUS,
  isSolid: false,
  shape: SHAPE,
  touches: (_, { height }) => height < SHAPE.height,
  variants: {
    spikes: {
      period: 144,
      activeTicks: 60,
      warnTicks: 36,
      jumpable: true,
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: 0 }),
      costs: {
        easy: { delay: 1, fails: 0.23 },
        normal: { delay: 1, fails: 0.13 },
        hard: { delay: 0, fails: 0.01 },
      },
    },
    spikesQuick: {
      period: 120,
      activeTicks: 66,
      warnTicks: 36,
      jumpable: true,
      difficulties: ['hard'],
      routes: ['long', 'middle', 'short'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: 0 }),
      costs: {
        easy: { delay: 1, fails: 0.31 },
        normal: { delay: 1, fails: 0.17 },
        hard: { delay: 0, fails: 0.01 },
      },
    },
    bakerPeel: {
      period: 144,
      activeTicks: 60,
      warnTicks: 36,
      jumpable: true,
      givesLoaf: true,
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle', 'short'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: 0 }),
      costs: {
        easy: { delay: 1, fails: 0.23 },
        normal: { delay: 1, fails: 0.13 },
        hard: { delay: 0, fails: 0.01 },
      },
    },
  },
} satisfies Mechanic;
