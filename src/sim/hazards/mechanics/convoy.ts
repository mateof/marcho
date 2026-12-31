import { PENALTY, PLAYER } from '../../tuning';
import { always, type Mechanic } from '../mechanic';

const SHAPE = { radius: 0.45 };

export const convoy = {
  reach: SHAPE.radius,
  isSolid: false,
  touches: () => false,
  shape: SHAPE,
  variants: {
    parade: {
      period: 1350,
      activeTicks: 900,
      warnTicks: 120,
      jumpable: false,
      roams: { speed: PLAYER.speed * 1.19, fewestCells: 12, mostCells: 16 },
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle', 'short'],
      penalty: always({ type: 'ride' }),
      costs: {
        easy: { delay: 0, fails: 0 },
        normal: { delay: 0, fails: 0 },
        hard: { delay: 0, fails: 0 },
      },
    },
    van: {
      period: 1500,
      activeTicks: 600,
      warnTicks: 90,
      jumpable: false,
      roams: { speed: PLAYER.speed * 0.667, fewestCells: 8, mostCells: 10 },
      difficulties: ['easy', 'normal', 'hard'],
      routes: ['long', 'middle', 'short'],
      penalty: always({ type: 'stun', ticks: PENALTY.stunTicks, pushSpeed: PENALTY.pushSpeed, pushes: 'along' }),
      costs: {
        easy: { delay: 0, fails: 0 },
        normal: { delay: 0, fails: 0 },
        hard: { delay: 0, fails: 0 },
      },
    },
  },
} satisfies Mechanic;
