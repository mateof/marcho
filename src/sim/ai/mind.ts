import { HAZARD_VARIANTS, type HazardVariantId, VARIANT_IDS } from '../hazards';
import { columnOf, rowOf, type Side } from '../maze/grid';
import { crossingCost } from '../maze/routeCost';
import { nextRandom, type RandomSource } from '../random';
import { DIFFICULTIES, type Difficulty, type Drop, type Hazard, type Level, type RouteKind, type Stream } from '../types';
import { BLINDED, type BotSkill, SKILLS } from './skill';
import { createTrickMind, type TrickMind } from './tricks';
import { type BotView, type Briefing, briefingOf, oneWaysFrom } from './view';

export interface Crossing {
  cell: number;
  jumpAt: number | null;
}

export interface Encounter {
  cell: number;
  clockError: number;
  isDistracted: boolean;
  readsTheSpin: boolean;
  readyAt: number;
  hasStopped: boolean;
}

export interface Shelter {
  hazard: number;
  facingX: number;
  facingZ: number;
  spot: { x: number; z: number } | null;
  leavesAt: number;
}

export interface Leap {
  cell: number;
  error: number;
  isSpent: boolean;
}

export interface Swerve {
  row: number;
  lane: number;
}

export interface Dodge {
  startsAt: number;
  isTried: boolean;
}

export interface BotMind extends RandomSource {
  skill: Difficulty;
  briefing: Briefing;
  passages: number[];
  overview: number[] | null;
  drops: Drop[];
  streams: (Stream | null)[];
  hazards: (Hazard | null)[];
  hazardCosts: number[];
  calmUntil: number[];
  weapons: number[];
  exitBias: number[];
  goal: number | null;
  changesOfMind: number;
  mistakenAt: number[];
  cell: number;
  path: number[];
  refusedStep: { from: number; to: number; cellsLeft: number } | null;
  crossing: Crossing | null;
  encounter: Encounter | null;
  alarmedAt: number | null;
  isThreatened: boolean;
  shelter: Shelter | null;
  dodge: Dodge | null;
  leap: Leap | null;
  swerve: Swerve | null;
  fancied: number[];
  startledUntil: number;
  repelled: number;
  caughtAt: number[];
  sureOfTheWay: boolean;
  hesitatesUntil: number;
  hopAt: number | null;
  greetAt: number | null;
  shoutAt: number | null;
  advised: { cell: number; points: Side; cellsLeft: number } | null;
  heardAt: number[];
  tricks: TrickMind;
  isInked: boolean;
}

const UNKNOWN = -1;
const FAVOURITE_BIAS = -700;
const COMMON_BACKTRACK = 4;
const PATCH_CELLS = 3;
const CHANCE_OF_A_FANCY = 0.5;

export function skillOf(mind: BotMind): BotSkill {
  return mind.isInked ? BLINDED[mind.skill] : SKILLS[mind.skill];
}

function expectedCost(variant: HazardVariantId, skill: Difficulty): number {
  return crossingCost(variant, 'normal', skill, { toKnot: COMMON_BACKTRACK, toCentre: 0 });
}

const STANDING_VARIANTS = VARIANT_IDS.filter((variant) => !HAZARD_VARIANTS[variant].roams);

const POINT_COST = Object.fromEntries(
  DIFFICULTIES.map((skill) => [
    skill,
    STANDING_VARIANTS.reduce((sum, variant) => sum + expectedCost(variant, skill), 0) / STANDING_VARIANTS.length,
  ]),
) as Record<Difficulty, number>;

function chooseFavourite(mind: BotMind): RouteKind {
  const chance = nextRandom(mind);
  const { preference } = skillOf(mind);
  if (chance < preference.long) return 'long';
  return chance < preference.long + preference.short ? 'short' : 'middle';
}

export function createMind(level: Level, skill: Difficulty, seed: number): BotMind {
  const count = level.size * level.size;
  const briefing = briefingOf(level);
  const mind: BotMind = {
    seed,
    skill,
    briefing,
    passages: new Array<number>(count).fill(UNKNOWN),
    overview: Array.from(level.passages),
    drops: [],
    streams: new Array<Stream | null>(count).fill(null),
    hazards: new Array<Hazard | null>(count).fill(null),
    hazardCosts: new Array<number>(count).fill(0),
    calmUntil: new Array<number>(count).fill(0),
    weapons: [],
    exitBias: [],
    goal: null,
    changesOfMind: 0,
    mistakenAt: [],
    cell: -1,
    path: [],
    refusedStep: null,
    crossing: null,
    encounter: null,
    alarmedAt: null,
    isThreatened: false,
    shelter: null,
    dodge: null,
    leap: null,
    swerve: null,
    fancied: [],
    startledUntil: 0,
    repelled: 0,
    caughtAt: [],
    sureOfTheWay: false,
    hesitatesUntil: 0,
    hopAt: null,
    greetAt: null,
    shoutAt: null,
    advised: null,
    heardAt: [],
    tricks: createTrickMind(),
    isInked: false,
  };
  const { recall } = skillOf(mind);
  const dotted = new Set(level.hazards.filter(({ track }) => track.length === 0).map(({ cell }) => cell));
  const patches = Math.ceil(level.size / PATCH_CELLS);
  const recalled = Array.from({ length: patches * patches }, () => nextRandom(mind) < recall);
  const patchOf = (cell: number): number =>
    Math.floor(rowOf(level.size, cell) / PATCH_CELLS) * patches + Math.floor(columnOf(level.size, cell) / PATCH_CELLS);
  for (let cell = 0; cell < count; cell++) {
    if (!recalled[patchOf(cell)]) continue;
    mind.passages[cell] = level.passages[cell];
    mind.drops.push(...oneWaysFrom(level, cell));
    if (dotted.has(cell)) mind.hazardCosts[cell] = POINT_COST[skill];
    if (level.weapons.includes(cell)) mind.weapons.push(cell);
  }
  const favourite = chooseFavourite(mind);
  const candidates = briefing.exits.filter(({ kind }) => kind === favourite);
  const chosen = candidates[Math.floor(nextRandom(mind) * candidates.length)];
  mind.exitBias = briefing.exits.map((exit) => (exit === chosen ? FAVOURITE_BIAS : 0));
  mind.fancied = level.slides.flatMap(({ path }) => (nextRandom(mind) < CHANCE_OF_A_FANCY ? path.slice(1) : []));
  return mind;
}

export function isRemembered(mind: BotMind, cell: number): boolean {
  return mind.passages[cell] !== UNKNOWN;
}

export function recallOverview(mind: BotMind): void {
  const { overview } = mind;
  if (!overview) return;
  mind.passages = mind.passages.map((passages, cell) => (passages === UNKNOWN ? overview[cell] : passages));
  mind.overview = null;
  mind.refusedStep = null;
  mind.advised = null;
}

export function remember(mind: BotMind, view: BotView): void {
  for (const { cell, passages, hazard, hasWeapon, calmUntil, drops, stream } of view.look()) {
    mind.passages[cell] = passages;
    mind.streams[cell] = stream;
    mind.drops.push(...drops.filter((drop) => !mind.drops.some(({ from, to }) => from === drop.from && to === drop.to)));
    mind.hazards[cell] = hazard;
    mind.calmUntil[cell] = calmUntil;
    mind.hazardCosts[cell] = hazard ? expectedCost(hazard.variant, mind.skill) : 0;
    const known = mind.weapons.indexOf(cell);
    if (hasWeapon && known < 0) mind.weapons.push(cell);
    if (!hasWeapon && known >= 0) mind.weapons.splice(known, 1);
  }
}
