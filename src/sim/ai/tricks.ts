import { mechanicOf } from '../hazards';
import { lengthOf } from '../math';
import { neighbour, SIDES, STEP_X, STEP_Z } from '../maze/grid';
import { nextRandom } from '../random';
import { centreX, centreZ } from '../space';
import { isItemReady } from '../tricks';
import { slapTargetOf } from '../tricks/slaps';
import { gapAhead } from '../tricks/shells';
import { SHELL } from '../tricks/tables';
import type { ItemId, Slap, TrickBody, TrickRules } from '../tricks/types';
import { MAZE } from '../tuning';
import type { Level, MatchState, PlayerInput, PlayerState } from '../types';
import { bestJump, canRunThrough } from './crossing';
import { type BotMind, skillOf } from './mind';
import { type BotView, isInSight } from './view';

export interface SeenRival extends Pick<PlayerState, 'x' | 'z' | 'vx' | 'vz' | 'facingX' | 'facingZ' | 'mode' | 'airTicks'> {
  seat: number;
  timesSlapped: number;
}

export interface SeenTricks {
  rules: TrickRules;
  rivals: SeenRival[];
  bodies: TrickBody[];
  isItemReady: boolean;
  slapTarget: number | null;
  slapComing: Slap | null;
}

export interface TrickMind {
  item: ItemId | null;
  itemSince: number;
  aimedSince: number | null;
  longWait: { cell: number; isLong: boolean } | null;
  chance: { seat: number; isTaken: boolean; until: number } | null;
  dodge: { threat: string; isTried: boolean } | null;
}

const FEWEST_HELD_TICKS = 60;
const IMPATIENT_AFTER = 300;
const BORED_AFTER = 600;
const LONG_WAIT_TICKS = 90;
const WAIT_STEP = 6;
const ROLLING_CELLS = 6;
const FACING_IT = 0.7;
const TAKE_OFF_TICKS = 9;
const NEW_CHANCE_TICKS = 60;
const MOST_SLAPS = 2;

export function createTrickMind(): TrickMind {
  return { item: null, itemSince: 0, aimedSince: null, longWait: null, chance: null, dodge: null };
}

export function seeTricks(level: Level, state: MatchState, index: number): SeenTricks | null {
  const { tricks, players } = state;
  if (tricks === null) return null;
  const self = players[index];
  return {
    rules: tricks.rules,
    rivals: players.flatMap(({ x, z, vx, vz, facingX, facingZ, mode, airTicks }, seat) => {
      if (seat === index || mode === 'out' || !isInSight(level, self, x, z)) return [];
      const timesSlapped = tricks.hits.filter(({ victim, trick }) => victim === seat && trick === 'slap').length;
      return [{ seat, x, z, vx, vz, facingX, facingZ, mode, airTicks, timesSlapped }];
    }),
    bodies: tricks.bodies.filter(({ x, z }) => isInSight(level, self, x, z)),
    isItemReady: isItemReady(state, index),
    slapTarget: slapTargetOf(level, state, index),
    slapComing: tricks.slaps.find(({ victim }) => victim === index) ?? null,
  };
}

export type TrickPlay = (mind: BotMind, view: BotView, tricks: SeenTricks, input: PlayerInput) => PlayerInput;

type ItemPlay = (mind: BotMind, view: BotView, tricks: SeenTricks) => boolean;

function hasHeldFor({ tricks }: BotMind, { tick }: BotView, ticks: number): boolean {
  return tick - tricks.itemSince >= ticks;
}

function hasStopped({ encounter, hazards }: BotMind): boolean {
  const hazard = encounter?.hasStopped ? hazards[encounter.cell] : null;
  return hazard !== null && !mechanicOf(hazard.variant).isSolid;
}

function waitsLong(mind: BotMind, { self, tick }: BotView): boolean {
  const { encounter } = mind;
  const hazard = encounter && hasStopped(mind) ? mind.hazards[encounter.cell] : null;
  if (!encounter || !hazard) return false;
  const known = mind.tricks.longWait;
  if (known?.cell === encounter.cell) return known.isLong;
  const offsetX = self.x - centreX(mind.briefing.size, hazard.cell);
  const offsetZ = self.z - centreZ(mind.briefing.size, hazard.cell);
  const [along, across] = hazard.axis === 'x' ? [offsetX, offsetZ] : [offsetZ, offsetX];
  const { caution } = skillOf(mind);
  const approach = { hazard, distance: Math.abs(along), speed: 0, heading: along > 0 ? -1 : 1, across, calmUntil: mind.calmUntil[hazard.cell] } as const;
  const waits = Array.from({ length: Math.ceil(LONG_WAIT_TICKS / WAIT_STEP) }, (_, step) => ({ ...approach, tick: tick + step * WAIT_STEP }));
  const isLong = waits.every((later) => !canRunThrough(later, encounter.clockError, caution) && bestJump(later, encounter.clockError, caution) === null);
  mind.tricks.longWait = { cell: encounter.cell, isLong };
  return isLong;
}

function isInLine(mind: BotMind, { self, cell }: BotView, rival: SeenRival): boolean {
  const gapX = rival.x - self.x;
  const gapZ = rival.z - self.z;
  const distance = lengthOf(gapX, gapZ);
  if (gapX * self.facingX + gapZ * self.facingZ < distance * FACING_IT) return false;
  const side = SIDES.find((candidate) => gapX * STEP_X[candidate] + gapZ * STEP_Z[candidate] >= distance * FACING_IT);
  if (side === undefined || Math.abs(gapX * STEP_Z[side]) + Math.abs(gapZ * STEP_X[side]) > SHELL.reach) return false;
  const cells = Math.ceil((distance - MAZE.cell / 2) / MAZE.cell);
  let at = cell;
  for (let step = 0; step < cells; step++) {
    if (step >= ROLLING_CELLS || ((mind.passages[at] >> side) & 1) === 0) return false;
    at = neighbour(mind.briefing.size, at, side);
    if (at < 0) return false;
  }
  return true;
}

function aims(mind: BotMind, view: BotView, { rivals }: SeenTricks): boolean {
  const { tricks } = mind;
  if (!rivals.some((rival) => rival.mode === 'running' && isInLine(mind, view, rival))) {
    tricks.aimedSince = null;
    return false;
  }
  tricks.aimedSince ??= view.tick;
  return view.tick - tricks.aimedSince >= skillOf(mind).reactionTicks;
}

export const ITEM_PLAYS: Partial<Record<ItemId, ItemPlay>> = {
  queimada: (mind, view) => view.self.shieldTicks === 0 && (waitsLong(mind, view) || (hasHeldFor(mind, view, IMPATIENT_AFTER) && hasStopped(mind))),
  vieira: (mind, view, seen) => aims(mind, view, seen) || hasHeldFor(mind, view, BORED_AFTER),
};

function useItem(mind: BotMind, view: BotView, seen: SeenTricks, input: PlayerInput): PlayerInput {
  const { tricks } = mind;
  const { item, mode } = view.self;
  if (item !== tricks.item) Object.assign(tricks, { item, itemSince: view.tick, aimedSince: null });
  if (item === null || mode !== 'running' || input.act || !seen.isItemReady || !hasHeldFor(mind, view, FEWEST_HELD_TICKS)) return input;
  return ITEM_PLAYS[item]?.(mind, view, seen) ? { ...input, item: view.tick % 2 === 0 } : input;
}

function slap(mind: BotMind, view: BotView, { slapTarget, rivals }: SeenTricks, input: PlayerInput): PlayerInput {
  const { tricks } = mind;
  if (slapTarget === null || input.act || view.self.mode !== 'running') return input;
  if (tricks.chance?.seat !== slapTarget || view.tick > tricks.chance.until) {
    const timesSlapped = rivals.find(({ seat }) => seat === slapTarget)?.timesSlapped ?? 0;
    tricks.chance = { seat: slapTarget, isTaken: nextRandom(mind) < skillOf(mind).slaps && timesSlapped < MOST_SLAPS, until: 0 };
  }
  tricks.chance.until = view.tick + NEW_CHANCE_TICKS;
  return tricks.chance.isTaken ? { ...input, act: view.tick % 2 === 0 } : input;
}

function jumpsAway(mind: BotMind, threat: string): boolean {
  const { tricks } = mind;
  if (tricks.dodge?.threat !== threat) tricks.dodge = { threat, isTried: nextRandom(mind) < skillOf(mind).dodges };
  return tricks.dodge.isTried;
}

function dodgeSlap(mind: BotMind, { self, tick }: BotView, { slapComing }: SeenTricks, input: PlayerInput): PlayerInput {
  if (slapComing === null || self.airTicks > 0) return input;
  const { by, ticksLeft } = slapComing;
  return jumpsAway(mind, `slap ${by} ${tick + ticksLeft}`) ? { ...input, jump: tick % 2 === 0 } : input;
}

function dodgeShell(mind: BotMind, { self, tick }: BotView, { bodies }: SeenTricks, input: PlayerInput): PlayerInput {
  if (self.airTicks > 0) return input;
  for (const shell of bodies) {
    const ahead = shell.trick === 'vieira' ? gapAhead(shell, self) : null;
    if (ahead === null) continue;
    const closing = SHELL.speed - (self.vx * shell.vx + self.vz * shell.vz) / SHELL.speed;
    const arrives = (ahead - SHELL.reach) / Math.max(closing, SHELL.speed / 4);
    if (jumpsAway(mind, `shell ${shell.id} ${shell.bouncesLeft}`) && arrives < TAKE_OFF_TICKS) return { ...input, jump: tick % 2 === 0 };
  }
  return input;
}

export const TRICK_PLAYS: TrickPlay[] = [slap, useItem, dodgeSlap, dodgeShell];

export function playTricks(mind: BotMind, view: BotView, input: PlayerInput): PlayerInput {
  const { tricks } = view;
  if (tricks === null) return input;
  return TRICK_PLAYS.reduce((played, play) => play(mind, view, tricks, played), input);
}
