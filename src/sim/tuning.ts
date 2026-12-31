import type { Difficulty } from './types';

export const TICK_RATE = 60;

export const MAZE = {
  cell: 3.2,
  corridor: 2.6,
};

export const PLAYER = {
  radius: 0.35,
  speed: 5.6 / TICK_RATE,
  acceleration: 5.6 / TICK_RATE / 8,
  jumpTicks: 36,
  jumpHeight: 1,
  jumpMemory: 6,
  startRing: 0.9,
};

export const INPUT_RANGE = 127;

export const PENALTY = {
  stunTicks: 72,
  knotTicks: 48,
  centreTicks: 90,
  shieldTicks: 90,
  pushTicks: 48,
  pushSpeed: 0.134,
};

export const CHASER = {
  radius: 0.45,
  zoneReach: 4,
  wakeSteps: 3,
  sightSteps: 5,
  warnTicks: 48,
  giveUpTicks: 240,
  returnTicks: 900,
};

export const CHASER_COSTS: Record<Difficulty, number> = { easy: 160, normal: 130, hard: 45 };

export const WEAPON = {
  reach: 8.5,
  pickupRadius: 0.9,
  regrowTicks: 1200,
};

export const LOOKOUT = {
  radius: 0.8,
  stillTicks: 60,
  viewTicks: 150,
  viewCells: 9,
};

export const MATCH = {
  descentTicks: 120,
  countdownTicks: 120,
  courtesyTicks: 1200,
  limitTicks: 14400,
};

export interface Rules {
  size: number;
  overviewTicks: number;
  visionRadius: number;
  chaserSpeed: number;
}

export const RULES: Record<Difficulty, Rules> = {
  easy: { size: 21, overviewTicks: 720, visionRadius: 11.7, chaserSpeed: PLAYER.speed * 0.85 },
  normal: { size: 25, overviewTicks: 480, visionRadius: 10.1, chaserSpeed: PLAYER.speed * 0.92 },
  hard: { size: 31, overviewTicks: 300, visionRadius: 8.5, chaserSpeed: PLAYER.speed * 0.92 },
};
