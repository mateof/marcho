import { mechanicOf } from '../hazards';
import { lengthOf } from '../math';
import { neighbour, type Side, sideBetween, SIDES, STEP_X, STEP_Z } from '../maze/grid';
import { nextRandom } from '../random';
import { shieldLeft } from '../setbacks';
import { centreX, centreZ } from '../space';
import { isItemReady } from '../tricks';
import { slapTargetOf } from '../tricks/slaps';
import { throwTargetOf } from '../tricks/throws';
import { gapAhead, isComingAt, spinLeft } from '../tricks/shells';
import { FIRE, PEEL, RING, SHELL, SWAY, TRICKS } from '../tricks/tables';
import type { Bump } from '../slides';
import type { ItemId, Slap, Threat, TrickBody, TrickRules } from '../tricks/types';
import { MAZE, PLAYER } from '../tuning';
import type { Level, MatchState, PlayerInput, PlayerState } from '../types';
import { bestJump, canRunThrough } from './crossing';
import { type BotMind, skillOf } from './mind';
import { paceOfRival } from './pace';
import { type BotView, isInSight } from './view';

export interface SeenRival extends Pick<PlayerState, 'x' | 'z' | 'vx' | 'vz' | 'facingX' | 'facingZ' | 'mode' | 'airTicks'> {
  seat: number;
  timesSlapped: number;
}

export interface SeenTricks {
  rules: TrickRules;
  rivals: SeenRival[];
  bodies: TrickBody[];
  shellsComing: TrickBody[];
  isItemReady: boolean;
  slapTarget: number | null;
  slapComing: Slap | null;
  throwTarget: number | null;
  threats: Threat[];
  basketOnSlide: Bump | null;
}

export interface TrickMind {
  item: ItemId | null;
  itemSince: number;
  aimedSince: number | null;
  longWait: { cell: number; isLong: boolean } | null;
  chance: { seat: number; isTaken: boolean; until: number } | null;
  dodge: { threat: string; isTried: boolean } | null;
  steadies: { leg: number; isTried: boolean } | null;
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
const FAR_AFTER = 300;
const HERBS_CELLS = 5;
const PEPPER_CELLS = 4;
const FOLLOWED_WITHIN = 3 * MAZE.cell;
const RING_ROOM = 0.45;
const WHILE_INKED = 0.25;

export function createTrickMind(): TrickMind {
  return { item: null, itemSince: 0, aimedSince: null, longWait: null, chance: null, dodge: null, steadies: null };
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
    shellsComing: tricks.bodies.filter((body) => body.trick === 'vieira' && isInSight(level, self, body.x, body.z) && isComingAt(level, body, self)),
    isItemReady: isItemReady(level, state, index),
    slapTarget: slapTargetOf(level, state, index),
    slapComing: tricks.slaps.find(({ victim }) => victim === index) ?? null,
    throwTarget: throwTargetOf(level, state, index),
    basketOnSlide: self.item === null && self.slide !== null ? (tricks.baskets.find(({ ride, openedBy }) => ride?.slide === self.slide?.slide && !openedBy.includes(index))?.ride ?? null) : null,
    threats: tricks.threats.filter(({ by, victim, x, z }) => by !== index && (victim === index || isInSight(level, self, x, z))),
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
  const approach = { hazard, distance: Math.abs(along), speed: 0, heading: along > 0 ? -1 : 1, across, calmUntil: mind.calmUntil[hazard.cell], pace: paceOfRival(self) } as const;
  const waits = Array.from({ length: Math.ceil(LONG_WAIT_TICKS / WAIT_STEP) }, (_, step) => ({ ...approach, tick: tick + step * WAIT_STEP }));
  const isLong = waits.every((later) => !canRunThrough(later, encounter.clockError, caution) && bestJump(later, encounter.clockError, caution) === null);
  mind.tricks.longWait = { cell: encounter.cell, isLong };
  return isLong;
}

function leadsOnlyTo({ passages }: BotMind, cell: number, side: Side): boolean {
  return passages[cell] === 1 << side;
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
    if (at < 0 || leadsOnlyTo(mind, at, side)) return false;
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

function straightAhead(mind: BotMind): number {
  const { path } = mind;
  const { size } = mind.briefing;
  if (path.length < 2) return 0;
  const step = path[1] - path[0];
  const side = sideBetween(size, path[0], path[1]);
  let cells = 0;
  while (cells + 1 < path.length && path[cells + 1] - path[cells] === step && !leadsOnlyTo(mind, path[cells + 1], side) && mind.hazards[path[cells + 1]] === null && mind.streams[path[cells + 1]] === null) cells++;
  return Math.min(cells, size);
}

function isFollowed({ self }: BotView, { rivals }: SeenTricks): boolean {
  return rivals.some(({ x, z }) => {
    const gapX = x - self.x;
    const gapZ = z - self.z;
    const distance = lengthOf(gapX, gapZ);
    return distance < FOLLOWED_WITHIN && gapX * self.facingX + gapZ * self.facingZ < -distance * FACING_IT;
  });
}

function needsUmbrella({ self, shadow }: BotView, { threats, shellsComing }: SeenTricks): boolean {
  if (self.effects.umbrella > 0) return false;
  const isAimedAt = threats.some(({ trick, x, z }) => TRICKS[trick].isStoppedByUmbrella && lengthOf(x - self.x, z - self.z) < MAZE.cell);
  return shadow !== null || isAimedAt || shellsComing.length > 0;
}

export const ITEM_PLAYS: Record<ItemId, ItemPlay> = {
  queimada: (mind, view) => shieldLeft(view.self) === 0 && (waitsLong(mind, view) || (hasHeldFor(mind, view, IMPATIENT_AFTER) && hasStopped(mind))),
  paraugas: (mind, view, seen) => needsUmbrella(view, seen) || hasHeldFor(mind, view, BORED_AFTER),
  allo: (mind, view) => (view.chaser !== null && mind.alarmedAt !== null) || hasHeldFor(mind, view, BORED_AFTER),
  herbas: (mind) => straightAhead(mind) >= HERBS_CELLS,
  pemento: (mind) => straightAhead(mind) >= PEPPER_CELLS,
  platano: (mind, view, seen) => isFollowed(view, seen) || hasHeldFor(mind, view, BORED_AFTER),
  orballo: (mind, view) => hasHeldFor(mind, view, FAR_AFTER),
  vieira: (mind, view, seen) => aims(mind, view, seen) || hasHeldFor(mind, view, BORED_AFTER),
  tinta: (mind, view) => hasHeldFor(mind, view, FAR_AFTER),
  polbo: () => true,
};

function useItem(mind: BotMind, view: BotView, seen: SeenTricks, input: PlayerInput): PlayerInput {
  const { tricks } = mind;
  const { item, mode } = view.self;
  if (item !== tricks.item) Object.assign(tricks, { item, itemSince: view.tick, aimedSince: null });
  if (item === null || mode !== 'running' || input.act || !seen.isItemReady || !hasHeldFor(mind, view, FEWEST_HELD_TICKS)) return input;
  return ITEM_PLAYS[item](mind, view, seen) ? { ...input, item: view.tick % 2 === 0 } : input;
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

function throwIt(mind: BotMind, view: BotView, { throwTarget, slapTarget }: SeenTricks, input: PlayerInput): PlayerInput {
  if (throwTarget === null || slapTarget !== null || input.act || view.self.mode !== 'running' || mind.alarmedAt !== null) return input;
  const needsItLater = mind.path.some((cell) => mind.briefing.zone.includes(cell));
  return needsItLater ? input : { ...input, act: view.tick % 2 === 0 };
}

function keepSteady(mind: BotMind, { self }: BotView, _seen: SeenTricks, input: PlayerInput): PlayerInput {
  if (self.effects.herbs === 0) {
    mind.tricks.steadies = null;
    return input;
  }
  const leg = Math.ceil(self.effects.herbs / (SWAY.ticks / 2));
  if (mind.tricks.steadies?.leg !== leg) mind.tricks.steadies = { leg, isTried: nextRandom(mind) < skillOf(mind).dodges };
  if (mind.tricks.steadies.isTried) return input;
  const isAlongX = Math.abs(input.x) >= Math.abs(input.z);
  const isTurning = Math.abs(input.x) > Math.abs(input.z) / 2 && Math.abs(input.z) > Math.abs(input.x) / 2;
  return isTurning ? input : { ...input, x: isAlongX ? input.x : 0, z: isAlongX ? 0 : input.z };
}

function growBlind(mind: BotMind, { self }: BotView, _seen: SeenTricks, input: PlayerInput): PlayerInput {
  if (self.effects.inked === 0 || self.airTicks > 0 || mind.crossing !== null) return input;
  return { ...input, x: Math.round(input.x * WHILE_INKED), z: Math.round(input.z * WHILE_INKED) };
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

function dodgeShell(mind: BotMind, { self, tick }: BotView, { shellsComing }: SeenTricks, input: PlayerInput): PlayerInput {
  if (self.airTicks > 0) return input;
  for (const shell of shellsComing) {
    const ahead = gapAhead(shell, self) ?? 0;
    const closing = SHELL.speed - (self.vx * shell.vx + self.vz * shell.vz) / SHELL.speed;
    const arrives = spinLeft(shell) + (ahead - SHELL.reach) / Math.max(closing, SHELL.speed / 4);
    if (jumpsAway(mind, `shell ${shell.id} ${shell.bouncesLeft}`) && arrives < TAKE_OFF_TICKS) return { ...input, jump: tick % 2 === 0 };
  }
  return input;
}

function jumpOver(tick: number, input: PlayerInput): PlayerInput {
  return { ...input, jump: tick % 2 === 0 };
}

function dodgeThreats(mind: BotMind, { self, tick }: BotView, { threats }: SeenTricks, input: PlayerInput): PlayerInput {
  for (const { trick, by, x, z, ticksLeft } of threats) {
    if (trick === 'polbo' && self.airTicks === 0 && jumpsAway(mind, `arm ${by} ${tick + ticksLeft}`)) return jumpOver(tick, input);
    if (trick !== 'chestnut' && trick !== 'loaf') continue;
    const gapX = x - self.x;
    const gapZ = z - self.z;
    const distance = lengthOf(gapX, gapZ);
    const isRunningInto = gapX * input.x + gapZ * input.z > 0;
    if (distance > RING.radius + PLAYER.speed * ticksLeft || !isRunningInto || !jumpsAway(mind, `ring ${by} ${tick + ticksLeft}`)) continue;
    if (distance < RING.radius + RING_ROOM * 2) return { ...input, x: 0, z: 0 };
  }
  return input;
}

function dodgeOnTheFloor(mind: BotMind, { self, tick }: BotView, { bodies, rivals }: SeenTricks, input: PlayerInput): PlayerInput {
  if (self.airTicks > 0) return input;
  for (const { id, trick, by, x, z } of bodies) {
    if (trick === 'platano') {
      const gapX = x - self.x;
      const gapZ = z - self.z;
      const distance = lengthOf(gapX, gapZ);
      const isAhead = gapX * self.vx + gapZ * self.vz > 0 && Math.abs(gapX * self.facingZ - gapZ * self.facingX) < PEEL.reach;
      if (isAhead && distance < PEEL.reach + PLAYER.speed * TAKE_OFF_TICKS && jumpsAway(mind, `peel ${id}`)) return jumpOver(tick, input);
    }
    if (trick === 'fire') {
      const breather = rivals.find(({ seat }) => seat === by);
      if (breather && lengthOf(x - self.x, z - self.z) < FIRE.reach + MAZE.cell / 4 && jumpsAway(mind, `fire ${id}`)) return jumpOver(tick, input);
    }
  }
  return input;
}

export const TRICK_PLAYS: TrickPlay[] = [slap, throwIt, useItem, keepSteady, growBlind, dodgeSlap, dodgeShell, dodgeThreats, dodgeOnTheFloor];

export function playTricks(mind: BotMind, view: BotView, input: PlayerInput): PlayerInput {
  const { tricks } = view;
  if (tricks === null) return input;
  return TRICK_PLAYS.reduce((played, play) => play(mind, view, tricks, played), input);
}
