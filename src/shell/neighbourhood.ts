import { hazardPose, type HazardStage, hazardTick, isHazardCalm, mechanicOf } from '../sim/hazards';
import { lengthOf } from '../sim/math';
import { centreX, centreZ } from '../sim/space';
import { DOGS, PIPER } from '../sim/tuning';
import type { Carried, Hazard, Level, MatchState, PlayerState } from '../sim/types';

export type UseMeaning = 'shout' | 'greet' | 'playIt' | 'throw' | 'gesture';

export const SHOUTS_NEEDED = DOGS.shoutsToFree;

export function kindOf(hazard: Hazard | undefined): string {
  return hazard?.kind ?? '';
}

export function carriedBy({ carries }: PlayerState): Carried | null {
  return carries;
}

export function isBitten({ bittenTicks }: PlayerState): boolean {
  return bittenTicks > 0;
}

export function shoutsLeft({ shouts }: PlayerState): number {
  return Math.max(1, SHOUTS_NEEDED - shouts);
}

function isNear(level: Level, player: PlayerState, cell: number, reach: number): boolean {
  return lengthOf(centreX(level.size, cell) - player.x, centreZ(level.size, cell) - player.z) < reach;
}

export function isHunting({ target, mode }: MatchState['chaser'], seat: number): boolean {
  return target === seat && ['warning', 'chasing', 'biting'].includes(mode);
}

function canScareDogs(level: Level, { chaser }: MatchState, player: PlayerState): boolean {
  if (level.chaser !== 'cans' || (chaser.mode !== 'warning' && chaser.mode !== 'chasing')) return false;
  return lengthOf(chaser.x - player.x, chaser.z - player.z) <= DOGS.shoutReach;
}

export function meaningOfUse(level: Level, state: MatchState, player: PlayerState): UseMeaning {
  if (isBitten(player)) return 'shout';
  const waitsForGreeting = level.hazards.some(
    ({ kind, variant, cell }, index) => kind === 'herminia' && !player.greeted.includes(index) && isNear(level, player, cell, mechanicOf(variant).reach),
  );
  if (waitsForGreeting) return 'greet';
  const piper = level.helpers.findIndex(({ kind, cell }) => kind === 'farruco' && isNear(level, player, cell, PIPER.reach));
  if (piper >= 0) return state.helpersReadyAt[piper] > state.tick ? 'gesture' : 'playIt';
  if (canScareDogs(level, state, player)) return 'shout';
  return player.carries ? 'throw' : 'gesture';
}

export interface NearbyHazard {
  index: number;
  kind: string;
  distance: number;
  across: number;
  stage: HazardStage;
}

function stageOf(hazard: Hazard, state: MatchState, index: number): HazardStage {
  return isHazardCalm(state, index) ? 'idle' : hazardPose(hazard, hazardTick(state, index)).stage;
}

export function hazardsAround(level: Level, state: MatchState, player: PlayerState, reach: number): NearbyHazard[] {
  const movers = new Map(state.movers.map((mover) => [mover.hazard, mover]));
  return level.hazards.flatMap((hazard, index) => {
    const { x, z } = movers.get(index) ?? { x: centreX(level.size, hazard.cell), z: centreZ(level.size, hazard.cell) };
    const across = x - player.x;
    const distance = lengthOf(across, z - player.z);
    return distance < reach ? [{ index, kind: kindOf(hazard), distance, across, stage: stageOf(hazard, state, index) }] : [];
  });
}

export function helpersAround(level: Level, player: PlayerState, reach: number): string[] {
  return level.helpers.filter(({ cell }) => isNear(level, player, cell, reach)).map(({ kind }) => kind);
}
