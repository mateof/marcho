import { clamp, lengthOf } from './math';
import { distancesFrom, pathTo } from './maze/distances';
import { isOpen, neighbour, sideBetween, SIDES, STEP_X } from './maze/grid';
import { isExposed, reel } from './setbacks';
import { cellAt, centreX, centreZ, nearestCell } from './space';
import { bite, isDog, letGo, stepBite } from './dogs';
import { GARLIC } from './tricks/tables';
import { isInTruce } from './truces';
import { CHASER, DOGS, PLAYER, RULES } from './tuning';
import type { ChaserState, Level, MatchState, PackMember, PlayerState } from './types';

const CATCH_DISTANCE = CHASER.radius + PLAYER.radius;
const CLOSE_STEPS = 2;
const PACK_GAP = 0.6;
const PACK_ROOM = 0.9;

export function createChaser(level: Level): ChaserState {
  const { den } = level.territory;
  return {
    x: centreX(level.size, den),
    z: centreZ(level.size, den),
    facingX: 0,
    facingZ: 1,
    mode: 'asleep',
    modeTicks: 0,
    target: null,
    goal: den,
    unseenTicks: 0,
  };
}

export function createPack(level: Level): PackMember[] {
  const { x, z, facingX, facingZ } = createChaser(level);
  if (!isDog(level)) return [];
  return Array.from({ length: DOGS.packSize }, (_, index) => ({ x: x + (index * 2 - 1) * PACK_GAP, z, facingX, facingZ }));
}

function chaserSpeed(level: Level): number {
  return isDog(level) ? PLAYER.speed * DOGS.pace : RULES[level.difficulty].chaserSpeed;
}

function isInStraightLine(level: Level, from: number, to: number): boolean {
  return SIDES.some((side) => {
    let cell = from;
    for (let step = 0; step < CHASER.sightSteps && isOpen(level, cell, side); step++) {
      cell = neighbour(level.size, cell, side);
      if (cell === to) return true;
    }
    return false;
  });
}

function isTempting({ chaser }: MatchState, player: PlayerState): boolean {
  if (!isExposed(player)) return false;
  return player.effects.garlic === 0 || lengthOf(player.x - chaser.x, player.z - chaser.z) > GARLIC.keepsAway;
}

function nearestPrey(level: Level, state: MatchState, sees: (steps: number, cell: number) => boolean): number | null {
  const { cells } = level.territory;
  const { chaser } = state;
  const candidates = state.players
    .map((player, index) => ({ player, index, cell: cellAt(level.size, player.x, player.z) }))
    .filter(({ player, cell }) => isTempting(state, player) && cells.includes(cell));
  if (candidates.length === 0) return null;
  const { steps } = distancesFrom(level, [cellAt(level.size, chaser.x, chaser.z)], (cell) => cells.includes(cell));
  let nearest: number | null = null;
  let fewest = Infinity;
  for (const { index, cell } of candidates) {
    if (steps[cell] < 0 || steps[cell] >= fewest || !sees(steps[cell], cell)) continue;
    fewest = steps[cell];
    nearest = index;
  }
  return nearest;
}

function moveStraight(chaser: PackMember, x: number, z: number, speed: number): void {
  const toX = x - chaser.x;
  const toZ = z - chaser.z;
  const distance = lengthOf(toX, toZ);
  if (distance === 0) return;
  const share = Math.min(1, speed / distance);
  chaser.x += toX * share;
  chaser.z += toZ * share;
  chaser.facingX = toX / distance;
  chaser.facingZ = toZ / distance;
}

function moveToCell(level: Level, chaser: PackMember, goal: number, speed: number): void {
  const { cells } = level.territory;
  const here = nearestCell(level.size, chaser.x, chaser.z);
  const isOutside = cellAt(level.size, chaser.x, chaser.z) < 0;
  if (here === goal || isOutside) {
    moveStraight(chaser, centreX(level.size, here), centreZ(level.size, here), speed);
    return;
  }
  const isHome = cells.includes(here);
  const [, next] = pathTo(distancesFrom(level, [here], (cell) => !isHome || cells.includes(cell)), goal);
  const goesAlongX = STEP_X[sideBetween(level.size, here, next)] !== 0;
  const offAxis = goesAlongX ? centreZ(level.size, here) - chaser.z : centreX(level.size, here) - chaser.x;
  const aligning = clamp(offAxis, -speed, speed);
  if (goesAlongX) chaser.z += aligning;
  else chaser.x += aligning;
  const left = speed - Math.abs(aligning);
  if (left > 0) moveStraight(chaser, centreX(level.size, next), centreZ(level.size, next), left);
}

function giveUp(state: MatchState): void {
  state.chaser.mode = 'returning';
  state.chaser.target = null;
  state.events.push({ type: 'chaserGivesUp' });
}

export function shooChaser(state: MatchState): void {
  const { chaser } = state;
  if (chaser.mode === 'biting' && chaser.target !== null) letGo(state, chaser.target);
  if (chaser.mode === 'warning' || chaser.mode === 'chasing' || chaser.mode === 'biting') giveUp(state);
}

function chase(level: Level, state: MatchState): void {
  const { chaser } = state;
  const speed = chaserSpeed(level);
  const here = cellAt(level.size, chaser.x, chaser.z);
  const seen = nearestPrey(level, state, (steps, cell) => steps <= CLOSE_STEPS || isInStraightLine(level, here, cell));
  if (seen === null) {
    const target = state.players[chaser.target ?? 0];
    chaser.unseenTicks += 1;
    const hasLeft = !level.territory.cells.includes(cellAt(level.size, target.x, target.z));
    if (hasLeft || !isTempting(state, target) || chaser.unseenTicks >= CHASER.giveUpTicks) {
      giveUp(state);
      return;
    }
    moveToCell(level, chaser, chaser.goal, speed);
    return;
  }
  const prey = state.players[seen];
  chaser.target = seen;
  chaser.unseenTicks = 0;
  chaser.goal = cellAt(level.size, prey.x, prey.z);
  if (chaser.goal === here) moveStraight(chaser, prey.x, prey.z, speed);
  else moveToCell(level, chaser, chaser.goal, speed);
  if (lengthOf(prey.x - chaser.x, prey.z - chaser.z) >= CATCH_DISTANCE) return;
  if (isDog(level)) {
    bite(state, seen);
    return;
  }
  reel(level, state, seen, level.difficulty === 'easy' ? 'knot' : 'centre', null);
  chaser.mode = 'returning';
  chaser.target = null;
}

function stepPack(level: Level, state: MatchState): void {
  const { chaser, pack } = state;
  const isHunting = chaser.mode === 'chasing';
  for (const dog of pack) {
    if (isHunting && lengthOf(chaser.x - dog.x, chaser.z - dog.z) < PACK_ROOM) continue;
    moveToCell(level, dog, isHunting ? cellAt(level.size, chaser.x, chaser.z) : level.territory.den, chaserSpeed(level));
  }
}

export function stepChaser(level: Level, state: MatchState): void {
  stepPack(level, state);
  if (state.chaser.mode !== 'biting' && isInTruce(state, state.chaser.x, state.chaser.z)) return;
  const { chaser } = state;
  const { den } = level.territory;
  if (chaser.mode === 'asleep') {
    const prey = nearestPrey(level, state, (steps) => steps <= CHASER.wakeSteps);
    if (prey === null) return;
    const { x, z } = state.players[prey];
    chaser.mode = 'warning';
    chaser.modeTicks = CHASER.warnTicks;
    chaser.target = prey;
    chaser.goal = cellAt(level.size, x, z);
    chaser.unseenTicks = 0;
    state.events.push({ type: 'chaserWakes', player: prey });
  } else if (chaser.mode === 'warning') {
    chaser.modeTicks -= 1;
    if (chaser.modeTicks === 0) chaser.mode = 'chasing';
  } else if (chaser.mode === 'chasing') {
    chase(level, state);
  } else if (chaser.mode === 'returning') {
    moveToCell(level, chaser, den, chaserSpeed(level));
    if (chaser.x === centreX(level.size, den) && chaser.z === centreZ(level.size, den)) chaser.mode = 'asleep';
  } else if (chaser.mode === 'biting') {
    stepBite(level, state);
  } else if (chaser.mode === 'sitting') {
    chaser.modeTicks -= 1;
    if (chaser.modeTicks === 0) chaser.mode = 'returning';
  } else {
    chaser.modeTicks -= 1;
    if (chaser.modeTicks > 0) return;
    Object.assign(chaser, createChaser(level));
    state.events.push({ type: 'chaserReturns' });
  }
}
