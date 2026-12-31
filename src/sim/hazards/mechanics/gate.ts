import { PENALTY, PLAYER } from '../../tuning';
import { always, type Mechanic } from '../mechanic';

const SHAPE = { halfDepth: 0.15 };

export const gate = {
  reach: SHAPE.halfDepth + PLAYER.radius,
  isSolid: true,
  shape: SHAPE,
  touches: () => true,
  variants: {
    gate: {
      period: 192,
      activeTicks: 96,
      warnTicks: 30,
      jumpable: false,
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: 0 }),
      costs: {
        easy: { delay: 33, fails: 0.02 },
        normal: { delay: 34, fails: 0.01 },
        hard: { delay: 34, fails: 0 },
      },
    },
    gateQuick: {
      period: 168,
      activeTicks: 102,
      warnTicks: 30,
      jumpable: false,
      difficulties: ['hard'],
      routes: ['middle'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: 0 }),
      costs: {
        easy: { delay: 41, fails: 0.03 },
        normal: { delay: 43, fails: 0.01 },
        hard: { delay: 43, fails: 0 },
      },
    },
  },
} satisfies Mechanic;
