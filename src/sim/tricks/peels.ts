import { isClearOfHazards } from '../gulls';
import { lengthOf } from '../math';
import { isCarried } from '../setbacks';
import { cellAt } from '../space';
import type { Level, MatchState, PlayerState } from '../types';
import { keepInsideWalls } from '../walls';
import { isNearAnExit } from './blows';
import { addBody } from './bodies';
import { PEEL } from './tables';
import type { Blow, TrickBody, Tricks } from './types';

const ROOM = 0.3;
const STEPS = 2;

function whereItDrops(level: Level, { x, z, facingX, facingZ }: PlayerState): { x: number; z: number } {
  const spot = { x, z };
  for (let step = 0; step < STEPS; step++) {
    spot.x -= (facingX * PEEL.behind) / STEPS;
    spot.z -= (facingZ * PEEL.behind) / STEPS;
    keepInsideWalls(level, spot, ROOM);
  }
  return spot;
}

export function canDropPeel(level: Level, state: MatchState, index: number): boolean {
  const { x, z } = state.players[index];
  const cell = cellAt(level.size, x, z);
  const spot = whereItDrops(level, state.players[index]);
  const isBesideSlide = [cell, cellAt(level.size, spot.x, spot.z)].some((under) => level.slides.some(({ path }) => path.includes(under)));
  return cell >= 0 && !isBesideSlide && !isNearAnExit(level, cell) && isClearOfHazards(level, state, x, z);
}

function sweepUp(tricks: Tricks, isSuch: (body: TrickBody) => boolean, most: number): void {
  const laid = tricks.bodies.filter((body) => body.trick === 'platano' && isSuch(body));
  const extra = laid.slice(0, Math.max(0, laid.length - most));
  tricks.bodies = tricks.bodies.filter((body) => !extra.includes(body));
}

export function dropPeel(level: Level, state: MatchState, index: number): Blow[] {
  const tricks = state.tricks!;
  const spot = whereItDrops(level, state.players[index]);
  addBody(tricks, { trick: 'platano', by: index, ...spot, vx: 0, vz: 0, ticksLeft: PEEL.ticks, bouncesLeft: 0, passed: [index] });
  sweepUp(tricks, ({ by }) => by === index, PEEL.mostOwn);
  sweepUp(tricks, () => true, PEEL.most);
  return [];
}

export function treadOnPeels(state: MatchState, tricks: Tricks): Blow[] {
  const blows: Blow[] = [];
  for (const peel of tricks.bodies) {
    if (peel.trick !== 'platano') continue;
    peel.ticksLeft -= 1;
    const distanceOf = (index: number): number => lengthOf(state.players[index].x - peel.x, state.players[index].z - peel.z);
    peel.passed = peel.passed.filter((index) => distanceOf(index) < PEEL.reach);
    state.players.forEach((player, victim) => {
      const distance = distanceOf(victim);
      if (player.mode === 'out' || isCarried(player) || distance >= PEEL.reach || peel.passed.includes(victim)) return;
      blows.push({
        victim,
        by: peel.by,
        trick: 'platano',
        distance,
        body: peel.id,
        settle: (verdict) => {
          if (verdict === 'hit') peel.ticksLeft = 0;
          else peel.passed.push(victim);
        },
      });
    });
  }
  return blows;
}
