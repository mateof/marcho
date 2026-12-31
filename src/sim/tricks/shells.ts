import { clamp, lengthOf } from '../math';
import { type Side, SIDES, STEP_X, STEP_Z } from '../maze/grid';
import { cellAt, centreX, centreZ } from '../space';
import { MAZE } from '../tuning';
import type { Level, MatchState, PlayerState } from '../types';
import { hasPassage } from '../walls';
import { addBody } from './bodies';
import { isStraightWalk } from './lines';
import { hasFreeHand } from './slaps';
import { SHELL } from './tables';
import type { Blow, TrickBody, Tricks, Verdict } from './types';

const ROOM = MAZE.corridor / 2 - SHELL.radius;

type Rolling = Pick<TrickBody, 'x' | 'z' | 'vx' | 'vz'>;

function rollingFrom(level: Level, { x, z, facingX, facingZ }: PlayerState): Rolling | null {
  const { size } = level;
  const cell = cellAt(size, x, z);
  const towards = (side: Side): number => STEP_X[side] * facingX + STEP_Z[side] * facingZ;
  const ways = SIDES.filter((side) => cell >= 0 && hasPassage(level, cell, side));
  if (ways.length === 0) return null;
  const way = ways.reduce((best, side) => (towards(side) > towards(best) ? side : best));
  const isAlongX = STEP_X[way] !== 0;
  return {
    x: isAlongX ? x : clamp(x, centreX(size, cell) - ROOM, centreX(size, cell) + ROOM),
    z: isAlongX ? clamp(z, centreZ(size, cell) - ROOM, centreZ(size, cell) + ROOM) : z,
    vx: STEP_X[way] * SHELL.speed,
    vz: STEP_Z[way] * SHELL.speed,
  };
}

export function rollShell(level: Level, state: MatchState, index: number): Blow[] | null {
  const rolling = rollingFrom(level, state.players[index]);
  if (rolling === null) return null;
  addBody(state.tricks!, { trick: 'vieira', by: index, ...rolling, ticksLeft: SHELL.ticks + SHELL.spinTicks, bouncesLeft: SHELL.bounces, passed: [index] });
  return [];
}

export function spinLeft({ ticksLeft }: Pick<TrickBody, 'ticksLeft'>): number {
  return Math.max(0, ticksLeft - SHELL.ticks);
}

function spin(level: Level, shell: TrickBody, thrower: PlayerState): void {
  Object.assign(shell, rollingFrom(level, thrower));
  if (!hasFreeHand(thrower) && thrower.fall?.into !== 'drop') shell.ticksLeft = 0;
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

export function gapAhead(shell: Rolling, { x, z }: { x: number; z: number }): number | null {
  const gapX = x - shell.x;
  const gapZ = z - shell.z;
  const ahead = (gapX * shell.vx + gapZ * shell.vz) / SHELL.speed;
  const aside = Math.abs(gapX * shell.vz - gapZ * shell.vx) / SHELL.speed;
  return ahead > 0 && ahead < SHELL.warnReach && aside < MAZE.corridor / 2 ? ahead : null;
}

export function isComingAt(level: Level, shell: Rolling, spot: { x: number; z: number }): boolean {
  if (gapAhead(shell, spot) === null) return false;
  const here = cellAt(level.size, shell.x, shell.z);
  const there = cellAt(level.size, spot.x, spot.z);
  const side = SIDES.find((candidate) => STEP_X[candidate] * shell.vx + STEP_Z[candidate] * shell.vz > 0)!;
  return here >= 0 && there >= 0 && isStraightWalk(level, here, there, side, SHELL.warnReach);
}

export function isStillHarmlessTo({ by, bouncesLeft }: Pick<TrickBody, 'by' | 'bouncesLeft'>, seat: number): boolean {
  return seat === by && SHELL.bounces - bouncesLeft < SHELL.bouncesBeforeOwn;
}

export function rollOn(level: Level, state: MatchState, tricks: Tricks): Blow[] {
  const blows: Blow[] = [];
  for (const shell of tricks.bodies) {
    if (shell.trick !== 'vieira') continue;
    const isInHand = spinLeft(shell) > 0;
    shell.ticksLeft -= 1;
    if (isInHand) spin(level, shell, state.players[shell.by]);
    else {
      shell.x += shell.vx;
      shell.z += shell.vz;
      bounce(level, shell);
    }
    if (shell.ticksLeft <= 0) continue;
    state.players.forEach((player, victim) => {
      if (player.mode === 'out' || shell.passed.includes(victim) || isStillHarmlessTo(shell, victim)) return;
      const distance = lengthOf(player.x - shell.x, player.z - shell.z);
      const warning = shell.warned.find((known) => known.victim === victim);
      if (warning === undefined) {
        if (!isComingAt(level, shell, player)) return;
        shell.warned.push({ victim, tick: state.tick });
        state.events.push({ type: 'trickWarns', player: victim, trick: 'vieira', by: shell.by });
      } else if (distance < SHELL.reach && !isInHand) {
        if (state.tick - warning.tick < SHELL.noticeTicks) {
          shell.passed.push(victim);
          return;
        }
        const settle = (verdict: Verdict): void => {
          if (verdict === 'hit' || verdict === 'umbrella') shell.ticksLeft = 0;
          else shell.passed.push(victim);
        };
        blows.push({ victim, by: shell.by, trick: 'vieira', distance, body: shell.id, warnedAt: warning.tick, settle });
      }
    });
  }
  return blows;
}
