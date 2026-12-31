import { clamp, turnCosine, turnSine } from '../../math';
import { MAZE, PENALTY } from '../../tuning';
import { always, type Contact, type Mechanic, TOUCH_RADIUS } from '../mechanic';

const SHAPE = { pivotAcross: -MAZE.corridor / 2, length: 2, halfWidth: 0.1, height: 0.45 };

function armTouches({ turn, along, across }: Contact): boolean {
  const directionAlong = turnCosine(turn);
  const directionAcross = turnSine(turn);
  const fromPivot = across - SHAPE.pivotAcross;
  const nearest = clamp(along * directionAlong + fromPivot * directionAcross, 0, SHAPE.length);
  const gapAlong = along - directionAlong * nearest;
  const gapAcross = fromPivot - directionAcross * nearest;
  const reach = SHAPE.halfWidth + TOUCH_RADIUS;
  return gapAlong * gapAlong + gapAcross * gapAcross < reach * reach;
}

export const bar = {
  reach: SHAPE.length + SHAPE.halfWidth + TOUCH_RADIUS,
  isSolid: false,
  shape: SHAPE,
  touches: ({ jumpable }, contact) => (!jumpable || contact.height < SHAPE.height) && armTouches(contact),
  variants: {
    barLow: {
      period: 168,
      activeTicks: 84,
      warnTicks: 0,
      jumpable: true,
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: PENALTY.pushSpeed }),
      costs: {
        easy: { delay: 2, fails: 0.27 },
        normal: { delay: 1, fails: 0.14 },
        hard: { delay: 0, fails: 0.01 },
      },
    },
    barLowQuick: {
      period: 140,
      activeTicks: 70,
      warnTicks: 0,
      jumpable: true,
      difficulties: ['hard'],
      routes: ['long', 'middle'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: PENALTY.pushSpeed }),
      costs: {
        easy: { delay: 3, fails: 0.29 },
        normal: { delay: 1, fails: 0.15 },
        hard: { delay: 0, fails: 0.01 },
      },
    },
    barHigh: {
      period: 168,
      activeTicks: 84,
      warnTicks: 0,
      jumpable: false,
      difficulties: ['normal', 'hard'],
      routes: ['middle', 'short'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: PENALTY.pushSpeed }),
      costs: {
        easy: { delay: 35, fails: 0.31 },
        normal: { delay: 39, fails: 0.18 },
        hard: { delay: 36, fails: 0.03 },
      },
    },
  },
} satisfies Mechanic;
