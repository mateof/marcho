import { PENALTY } from '../../tuning';
import { always, type Mechanic, TOUCH_RADIUS } from '../mechanic';

function bodyAt(turn: number): number {
  const share = turn < 0.5 ? turn * 2 : 2 - turn * 2;
  return (share * 2 - 1) * SHAPE.halfLength;
}

const SHAPE = { halfLength: 1.6, halfDepth: 0.35, height: 0.35, clawHeight: 1.3 };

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
      period: 240,
      activeTicks: 54,
      warnTicks: 30,
      jumpable: true,
      pulses: [
        [0, 54],
        [120, 54],
      ],
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle', 'short'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: PENALTY.pushSpeed }),
      costs: {
        easy: { delay: 58, fails: 0.6 },
        normal: { delay: 61, fails: 0.35 },
        hard: { delay: 31, fails: 0.03 },
      },
    },
  },
} satisfies Mechanic;
