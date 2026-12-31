import type { ChaserKind, Difficulty, GullFrequency } from './types';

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

export const BOOST = {
  hastePace: 1.2,
  hasteTicks: 90,
  greetTicks: 132,
  greetLimit: 0.7,
  loafEvery: 900,
};

export const CONVOY = {
  contact: 0.8,
  carryGap: 0.7,
  mostRideCells: 6,
  junctionRoom: 0.5,
  truceBehind: 10.7,
  truceLinger: 60,
};

export const PIPER = {
  reach: 2.8,
  radius: 10,
  truceTicks: 240,
  restTicks: 1200,
  danceTicks: 24,
};

export const ADVICE = {
  cells: 2,
  misleads: 0.75,
};

export const DOGS = {
  pace: 0.96,
  packSize: 2,
  bittenPace: 0.55,
  bittenTicks: 150,
  shoutsToFree: 3,
  shoutReach: 2.35,
  shoutTicks: 24,
  shoutWait: 60,
  sitTicks: 120,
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

export const CHASER_COSTS: Record<ChaserKind, Record<Difficulty, number>> = {
  xabaril: { easy: 120, normal: 90, hard: 45 },
  cans: { easy: 75, normal: 75, hard: 40 },
};

export const WEAPON = {
  reach: 8.5,
  pickupRadius: 0.9,
  regrowTicks: 1200,
  throwTicks: 18,
};

export const LOOKOUT = {
  radius: 0.8,
  stillTicks: 60,
  viewTicks: 150,
  viewCells: 9,
};

export const GULLS = {
  calendar: {
    none: { passes: 0, firstAt: 0, wait: 0 },
    rare: { passes: 2, firstAt: 2100, wait: 3000 },
    common: { passes: 4, firstAt: 1200, wait: 1500 },
  } satisfies Record<GullFrequency, { passes: number; firstAt: number; wait: number }>,
  spread: 120,
  followTicks: 54,
  fixedTicks: { easy: 48, normal: 30, hard: 30 } satisfies Record<Difficulty, number>,
  fallTicks: 18,
  leaveTicks: 60,
  radius: 0.65,
  clearCells: 2,
  stainTicks: 120,
  stainedPace: 0.6,
};

export const RELIEF = {
  levelHeight: 0.6,
  dropLevels: 2,
  fallTicks: 18,
};

export const STREAM = {
  width: 0.9,
  reach: 0.75,
  clearHeight: 0.35,
  outTicks: 36,
  fordReach: 1.2,
  fordPace: 0.7,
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
