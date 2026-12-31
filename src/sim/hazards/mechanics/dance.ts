import { always, type Mechanic, TOUCH_RADIUS } from '../mechanic';

const SHAPE = { radius: 1 };

export const dance = {
  reach: SHAPE.radius + TOUCH_RADIUS,
  isSolid: false,
  flings: (turn) => (turn < 0.5 ? 1 : -1),
  touches: () => true,
  shape: SHAPE,
  variants: {
    dance: {
      period: 432,
      activeTicks: 156,
      warnTicks: 30,
      jumpable: false,
      pulses: [
        [0, 156],
        [216, 156],
      ],
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['middle', 'short'],
      penalty: always({ type: 'fling', ticks: 24 }),
      costs: {
        easy: { delay: 56, fails: 0 },
        normal: { delay: 50, fails: 0 },
        hard: { delay: 40, fails: 0 },
      },
    },
  },
} satisfies Mechanic;
