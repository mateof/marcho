import { clamp, lengthOf } from '../math';
import { type Side, SIDES, STEP_X, STEP_Z } from '../maze/grid';
import { cellAt, centreX, centreZ } from '../space';
import { MAZE } from '../tuning';
import type { Level, MatchState } from '../types';
import { hasPassage } from '../walls';
import { SHELL } from './tables';
import type { Blow, TrickBody, Tricks, Verdict } from './types';

export interface ShellBlow extends Blow {
  shell: TrickBody;
}

const ROOM = MAZE.corridor / 2 - SHELL.radius;

export function rollShell(level: Level, state: MatchState, index: number): Blow[] | null {
  const tricks = state.tricks!;
  const { x, z, facingX, facingZ } = state.players[index];
  const { size } = level;
  const cell = cellAt(size, x, z);
  const towards = (side: Side): number => STEP_X[side] * facingX + STEP_Z[side] * facingZ;
  const ways = SIDES.filter((side) => hasPassage(level, cell, side));
  if (ways.length === 0) return null;
  const way = ways.reduce((best, side) => (towards(side) > towards(best) ? side : best));
  const isAlongX = STEP_X[way] !== 0;
  tricks.bodies.push({
    id: tricks.bodiesMade,
    trick: 'vieira',
    by: index,
    x: isAlongX ? x : clamp(x, centreX(size, cell) - ROOM, centreX(size, cell) + ROOM),
    z: isAlongX ? clamp(z, centreZ(size, cell) - ROOM, centreZ(size, cell) + ROOM) : z,
    vx: STEP_X[way] * SHELL.speed,
    vz: STEP_Z[way] * SHELL.speed,
    ticksLeft: SHELL.ticks,
    bouncesLeft: SHELL.bounces,
    warned: [],
    passed: [index],
  });
  tricks.bodiesMade += 1;
  return [];
}

function bounce(level: Level, shell: TrickBody): void {
  const cell = cellAt(level.size, shell.x, shell.z);
  if (cell < 0) {
    shell.ticksLeft = 0;
    return;
  }
  const side = SIDES.find((candidate) => STEP_X[candidate] * shell.vx + STEP_Z[candidate] * shell.vz > 0)!;
  const ahead = (shell.x - centreX(level.size, cell)) * STEP_X[side] + (shell.z - centreZ(level.size, cell)) * STEP_Z[side];
  if (hasPassage(level, cell, side) || ahead < ROOM) return;
  shell.x -= STEP_X[side] * (ahead - ROOM);
  shell.z -= STEP_Z[side] * (ahead - ROOM);
  shell.vx = -shell.vx;
  shell.vz = -shell.vz;
  shell.bouncesLeft -= 1;
  shell.warned = [];
  shell.passed = [];
  if (shell.bouncesLeft < 0) shell.ticksLeft = 0;
}

export function gapAhead(shell: Pick<TrickBody, 'x' | 'z' | 'vx' | 'vz'>, { x, z }: { x: number; z: number }): number | null {
  const gapX = x - shell.x;
  const gapZ = z - shell.z;
  const ahead = (gapX * shell.vx + gapZ * shell.vz) / SHELL.speed;
  const aside = Math.abs(gapX * shell.vz - gapZ * shell.vx) / SHELL.speed;
  return ahead > 0 && ahead < SHELL.warnReach && aside < MAZE.corridor / 2 ? ahead : null;
}

export function rollOn(level: Level, state: MatchState, tricks: Tricks): ShellBlow[] {
  const blows: ShellBlow[] = [];
  for (const shell of tricks.bodies) {
    if (shell.trick !== 'vieira') continue;
    shell.x += shell.vx;
    shell.z += shell.vz;
    shell.ticksLeft -= 1;
    bounce(level, shell);
    if (shell.ticksLeft <= 0) continue;
    state.players.forEach((player, victim) => {
      if (player.mode === 'out' || shell.passed.includes(victim)) return;
      const distance = lengthOf(player.x - shell.x, player.z - shell.z);
      if (distance < SHELL.reach) blows.push({ victim, by: shell.by, trick: 'vieira', distance, shell });
      else if (!shell.warned.includes(victim) && gapAhead(shell, player) !== null) {
        shell.warned.push(victim);
        state.events.push({ type: 'trickWarns', player: victim, trick: 'vieira', by: shell.by });
      }
    });
  }
  return blows;
}

export function settleShells(tricks: Tricks, blows: readonly ShellBlow[], verdicts: readonly Verdict[]): void {
  blows.forEach(({ shell, victim }, index) => {
    if (verdicts[index] === 'hit' || verdicts[index] === 'umbrella') shell.ticksLeft = 0;
    else shell.passed.push(victim);
  });
  tricks.bodies = tricks.bodies.filter(({ ticksLeft }) => ticksLeft > 0);
}
