import { HAZARD_VARIANTS, hazardPhase, hazardTick, mechanicOf, penaltyOf } from './hazards';
import { centreCell } from './maze/grid';
import { centreX, centreZ } from './space';
import { MAZE, PENALTY, PLAYER } from './tuning';
import type { Hazard, Level, MatchState, Mover, PlayerState } from './types';

export function shieldLeft({ shieldTicks, effects }: Pick<PlayerState, 'shieldTicks' | 'effects'>): number {
  return Math.max(shieldTicks, effects.flame);
}

export function isCarried({ fall, slide }: Pick<PlayerState, 'fall' | 'slide'>): boolean {
  return fall !== null || slide !== null;
}

export function isExposed(player: PlayerState): boolean {
  return player.mode === 'running' && shieldLeft(player) === 0 && player.heldBy === null && !isCarried(player);
}

export function placeInHazard(level: Level, hazard: Hazard, x: number, z: number): { along: number; across: number } {
  const offsetX = x - centreX(level.size, hazard.cell);
  const offsetZ = z - centreZ(level.size, hazard.cell);
  return hazard.axis === 'x' ? { along: offsetX, across: offsetZ } : { along: offsetZ, across: offsetX };
}

export function grab(state: MatchState, index: number, hazard: number, ticks: number, x: number, z: number): void {
  const player = state.players[index];
  player.mode = 'stunned';
  player.modeTicks = ticks;
  player.airTicks = 0;
  player.vx = 0;
  player.vz = 0;
  player.heldBy = hazard;
  player.holdToX = x;
  player.holdToZ = z;
  state.events.push({ type: 'caught', player: index, hazard });
}

function alongHazard(level: Level, hazard: Hazard, along: number): { x: number; z: number } {
  const x = centreX(level.size, hazard.cell);
  const z = centreZ(level.size, hazard.cell);
  return hazard.axis === 'x' ? { x: x + along, z } : { x, z: z + along };
}

function sideEntered(level: Level, hazard: Hazard, thread: readonly number[], along: number): number {
  const { reach } = mechanicOf(hazard.variant);
  for (let step = thread.length - 1; step >= 0; step--) {
    const cell = thread[step];
    const from = placeInHazard(level, hazard, centreX(level.size, cell), centreZ(level.size, cell)).along;
    if (Math.abs(from) >= reach) return Math.sign(from);
  }
  return along < 0 ? -1 : 1;
}

function stun(state: MatchState, index: number, hazard: number, ticks: number, isShoved = false): void {
  const player = state.players[index];
  player.mode = 'stunned';
  player.modeTicks = ticks;
  player.airTicks = 0;
  player.vx = 0;
  player.vz = 0;
  state.events.push({ type: isShoved ? 'shove' : 'stun', player: index, hazard });
}

function pathBackWithoutLoops(thread: readonly number[]): number[] {
  const path: number[] = [];
  for (let i = thread.length - 1; i >= 0; i = thread.indexOf(thread[i]) - 1) path.push(thread[i]);
  return path;
}

export function reel(level: Level, state: MatchState, index: number, to: 'knot' | 'centre', hazard: number | null): void {
  const player = state.players[index];
  player.mode = 'reeled';
  player.reelTicks = to === 'knot' ? PENALTY.knotTicks : PENALTY.centreTicks;
  player.modeTicks = player.reelTicks;
  player.airTicks = 0;
  player.vx = 0;
  player.vz = 0;
  player.reelFromX = player.x;
  player.reelFromZ = player.z;
  const laid = to === 'knot' ? player.thread.slice(player.thread.lastIndexOf(player.knot)) : player.thread;
  player.reelPath = pathBackWithoutLoops(laid);
  if (to === 'centre') player.knot = centreCell(level.size);
  state.events.push({ type: 'reel', player: index, to, hazard });
}

export function punish(level: Level, state: MatchState, index: number, hazardIndex: number, along: number): void {
  const player = state.players[index];
  const hazard = level.hazards[hazardIndex];
  const { axis, variant } = hazard;
  const { reach } = mechanicOf(variant);
  const penalty = penaltyOf(variant, level.difficulty);
  if (penalty.type === 'reel') {
    reel(level, state, index, penalty.to, hazardIndex);
    return;
  }
  if (penalty.type === 'ride') return;
  if (penalty.type === 'hold') {
    const { x, z } = alongHazard(level, hazard, sideEntered(level, hazard, player.thread, along) * (reach + PLAYER.radius));
    grab(state, index, hazardIndex, penalty.ticks, x, z);
    return;
  }
  if (penalty.type === 'fling') {
    const turn = hazardPhase(hazard, hazardTick(state, hazardIndex)) / HAZARD_VARIANTS[variant].period;
    const { x, z } = alongHazard(level, hazard, mechanicOf(variant).flings!(turn) * MAZE.cell);
    grab(state, index, hazardIndex, penalty.ticks, x, z);
    return;
  }
  stun(state, index, hazardIndex, penalty.ticks, penalty.pushes === 'along');
  const away = along < 0 && penalty.pushes !== 'along' ? -penalty.pushSpeed : penalty.pushSpeed;
  if (axis === 'x') player.vx = away;
  else player.vz = away;
}

export function release(state: MatchState, index: number): void {
  const player = state.players[index];
  if (player.heldBy === null) return;
  state.events.push({ type: 'released', player: index, hazard: player.heldBy });
  player.heldBy = null;
}

export function shove(
  state: MatchState,
  index: number,
  hazard: number,
  { facingX, facingZ }: Pick<Mover, 'facingX' | 'facingZ'>,
): void {
  stun(state, index, hazard, PENALTY.stunTicks, true);
  state.players[index].vx = facingX * PENALTY.pushSpeed;
  state.players[index].vz = facingZ * PENALTY.pushSpeed;
}
