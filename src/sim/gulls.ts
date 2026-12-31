import { isOpen, neighbour, SIDES } from './maze/grid';
import { lengthOf } from './math';
import { nextRandom } from './random';
import { isExposed } from './setbacks';
import { cellAt } from './space';
import { flipUmbrella } from './tricks/blows';
import { isHarmed } from './tricks/effects';
import { isInTruce } from './truces';
import { GULLS, PLAYER } from './tuning';
import type { Gull, GullFrequency, Level, MatchState, PlayerState, Sky } from './types';
import { keepInsideWalls } from './walls';

const SKY_SEED = 40503;

function isFirstStroll({ difficulty, round }: Level): boolean {
  return difficulty === 'easy' && round === 0;
}

function around(sky: Sky, middle: number, spread: number): number {
  return Math.round(middle + (nextRandom(sky) * 2 - 1) * spread);
}

export function createSky(level: Level, wanted: GullFrequency): Sky {
  const frequency = isFirstStroll(level) ? 'none' : wanted;
  const { passes, firstAt } = GULLS.calendar[frequency];
  const sky = { frequency, seed: Math.imul(level.seed + 1, SKY_SEED), passesLeft: passes, nextAt: 0 };
  sky.nextAt = around(sky, firstAt + GULLS.spread, GULLS.spread);
  return sky;
}

export function createGulls(players: readonly PlayerState[]): Gull[] {
  return players.map(({ x, z }, target) => ({ target, phase: 'away', ticksLeft: 0, x, z }));
}

export function landsAfter(level: Level): number {
  return GULLS.fixedTicks[level.difficulty] + GULLS.fallTicks;
}

export function whereItWouldBe(level: Level, { x, z, vx, vz }: PlayerState, ticks: number): { x: number; z: number } {
  let spot = { x, z };
  for (let tick = 0; tick < ticks; tick++) {
    const next = { x: spot.x + vx, z: spot.z + vz };
    keepInsideWalls(level, next, PLAYER.radius);
    if (cellAt(level.size, next.x, next.z) < 0) return spot;
    spot = next;
  }
  return spot;
}

export function isClearOfHazards(level: Level, state: MatchState, x: number, z: number): boolean {
  const start = cellAt(level.size, x, z);
  if (start < 0) return false;
  const dangers = [
    ...level.hazards.filter(({ track }) => track.length === 0).map(({ cell }) => cell),
    ...level.drops.flatMap(({ from, to }) => [from, to]),
    ...level.streams.filter(({ kind }) => kind === 'leap').map(({ cell }) => cell),
    ...state.movers.map((mover) => cellAt(level.size, mover.x, mover.z)),
  ];
  let reached = [start];
  for (let step = 0; step < GULLS.clearCells; step++) {
    if (reached.some((cell) => dangers.includes(cell))) return false;
    reached = reached.flatMap((cell) => SIDES.filter((side) => isOpen(level, cell, side)).map((side) => neighbour(level.size, cell, side)));
  }
  return !reached.some((cell) => dangers.includes(cell));
}

export function isFairGame(level: Level, state: MatchState, index: number): boolean {
  const player = state.players[index];
  const { chaser } = state;
  const isHunted = chaser.target === index && (chaser.mode === 'warning' || chaser.mode === 'chasing');
  const isLookingOut = player.stillTicks > 0 || player.lookoutTicks > 0;
  if (!isExposed(player) || player.guardTicks > 0 || player.bittenTicks > 0 || isHarmed(player) || isHunted || isLookingOut) return false;
  return !isInTruce(state, player.x, player.z) && isClearOfHazards(level, state, player.x, player.z);
}

function leave(gull: Gull): void {
  gull.phase = 'leaving';
  gull.ticksLeft = GULLS.leaveTicks;
}

function giveUp(state: MatchState, gull: Gull): void {
  leave(gull);
  state.events.push({ type: 'gullLeaves', player: gull.target });
}

function follow(level: Level, state: MatchState, gull: Gull): void {
  if (!isFairGame(level, state, gull.target)) {
    giveUp(state, gull);
    return;
  }
  gull.ticksLeft -= 1;
  const lead = Math.round(landsAfter(level) * (1 - gull.ticksLeft / GULLS.followTicks));
  Object.assign(gull, whereItWouldBe(level, state.players[gull.target], lead));
  if (gull.ticksLeft > 0) return;
  if (!isClearOfHazards(level, state, gull.x, gull.z)) {
    giveUp(state, gull);
    return;
  }
  gull.phase = 'fixed';
  gull.ticksLeft = GULLS.fixedTicks[level.difficulty];
  state.events.push({ type: 'gullFixes', player: gull.target });
}

function land(level: Level, state: MatchState, gull: Gull): void {
  const player = state.players[gull.target];
  const isHit = lengthOf(player.x - gull.x, player.z - gull.z) <= GULLS.radius && isFairGame(level, state, gull.target);
  const isCovered = isHit && player.effects.umbrella > 0;
  if (isCovered) flipUmbrella(state, gull.target, 'gull');
  else if (isHit) player.stainTicks = GULLS.stainTicks;
  state.events.push({ type: isHit && !isCovered ? 'splat' : 'gullMisses', player: gull.target });
  leave(gull);
}

function stepGull(level: Level, state: MatchState, gull: Gull): void {
  if (gull.phase === 'following') {
    follow(level, state, gull);
    return;
  }
  if (gull.ticksLeft > 0) gull.ticksLeft -= 1;
  if (gull.ticksLeft > 0) return;
  if (gull.phase === 'fixed') {
    gull.phase = 'falling';
    gull.ticksLeft = GULLS.fallTicks;
  } else if (gull.phase === 'falling') land(level, state, gull);
  else gull.phase = 'away';
}

function startPass(level: Level, state: MatchState): void {
  const { sky } = state;
  sky.passesLeft -= 1;
  sky.nextAt = state.tick + around(sky, GULLS.calendar[sky.frequency].wait, GULLS.spread);
  for (const gull of state.gulls) {
    if (!isFairGame(level, state, gull.target)) continue;
    const { x, z } = state.players[gull.target];
    Object.assign(gull, { phase: 'following', ticksLeft: GULLS.followTicks, x, z });
    state.events.push({ type: 'gullWarns', player: gull.target });
  }
}

function wipe(state: MatchState): void {
  state.players.forEach((player, index) => {
    if (player.stainTicks === 0) return;
    player.stainTicks -= 1;
    if (player.stainTicks === 0) state.events.push({ type: 'cleaned', player: index });
  });
}

export function stepGulls(level: Level, state: MatchState): void {
  wipe(state);
  if (state.players.some(({ mode }) => mode === 'out')) {
    state.sky.passesLeft = 0;
    for (const gull of state.gulls) {
      if (gull.phase !== 'away' && gull.phase !== 'leaving') giveUp(state, gull);
    }
  }
  for (const gull of state.gulls) stepGull(level, state, gull);
  if (state.sky.passesLeft > 0 && state.tick >= state.sky.nextAt) startPass(level, state);
}
