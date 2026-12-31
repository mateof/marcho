import { PENALTY } from '../../tuning';
import { always, type Mechanic, TOUCH_RADIUS } from '../mechanic';

function bodyAt(turn: number): number {
  const share = turn < 0.5 ? turn * 2 : 2 - turn * 2;
  return (share * 2 - 1) * SHAPE.halfLength;
}

const SHAPE = { halfLength: 1.6, halfDepth: 0.3, height: 0.25, clawHeight: 1.3 };

export const patrol = {
  reach: SHAPE.halfLength + SHAPE.halfDepth + TOUCH_RADIUS,
  isSolid: false,
  isAlwaysThere: true,
  demands: 'jumping',
  bodyAt,
  touches: (_, { turn, along, height, isActive }) =>
    height < (isActive ? SHAPE.clawHeight : SHAPE.height) &&
    Math.abs(along - bodyAt(turn)) < SHAPE.halfDepth + TOUCH_RADIUS,
  shape: SHAPE,
  variants: {
    patrol: {
      period: 336,
      activeTicks: 44,
      warnTicks: 30,
      jumpable: true,
      pulses: [
        [0, 44],
        [168, 44],
      ],
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle', 'short'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: PENALTY.pushSpeed }),
      costs: {
        easy: { delay: 16, fails: 0.5 },
        normal: { delay: 14, fails: 0.25 },
        hard: { delay: 12, fails: 0.02 },
      },
    },
  },
} satisfies Mechanic;
