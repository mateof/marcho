import { isOnTheRoad } from '../render/hazards/clock';
import { shownAs } from '../render/maps';
import { hazardPose, type HazardStage, hazardTick, isHazardCalm, mechanicOf } from '../sim/hazards';
import { lengthOf } from '../sim/math';
import { neighbour, SIDES } from '../sim/maze/grid';
import { cellAt, centreX, centreZ } from '../sim/space';
import { type Hitch, hitchOf } from '../sim/tricks';
import { slapTargetOf } from '../sim/tricks/slaps';
import { throwTargetOf } from '../sim/tricks/throws';
import type { ItemId } from '../sim/tricks/types';
import { DOGS, GULLS, PIPER, TICK_RATE } from '../sim/tuning';
import type { Carried, Hazard, Level, MatchState, PlayerState } from '../sim/types';
import { hasPassage } from '../sim/walls';
import { isWithinThrow } from '../sim/weapons';

export type UseMeaning = 'shout' | 'greet' | 'playIt' | 'throw' | 'slap' | Hitch | ItemId | 'gesture';

const BRAKING_TICKS = 0.35 * TICK_RATE + 8;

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

export function isDodgedByBraking({ players, gulls }: MatchState, own = 0): boolean {
  const [player, gull] = [players[own], gulls[own]];
  const covered = lengthOf(player.vx, player.vz) * BRAKING_TICKS;
  return lengthOf(gull.x - player.x, gull.z - player.z) - covered > GULLS.radius;
}

function canScareDogs(level: Level, { chaser }: MatchState, player: PlayerState): boolean {
  if (level.chaser !== 'cans' || (chaser.mode !== 'warning' && chaser.mode !== 'chasing')) return false;
  return lengthOf(chaser.x - player.x, chaser.z - player.z) <= DOGS.shoutReach;
}

export function meaningOfUse(level: Level, state: MatchState, player: PlayerState): UseMeaning {
  if (isBitten(player)) return 'shout';
  if (level.hazards.some(({ kind, variant, cell }) => kind === 'herminia' && isNear(level, player, cell, mechanicOf(variant).reach))) return 'greet';
  const piper = level.helpers.findIndex(({ kind, cell }) => kind === 'farruco' && isNear(level, player, cell, PIPER.reach));
  if (piper >= 0) return state.helpersReadyAt[piper] > state.tick ? 'gesture' : 'playIt';
  if (canScareDogs(level, state, player)) return 'shout';
  if (state.tricks === null) return player.carries ? 'throw' : 'gesture';
  if (player.armed && state.chaser.mode !== 'defeated' && isWithinThrow(player, state.chaser)) return 'throw';
  const seat = state.players.indexOf(player);
  if (slapTargetOf(level, state, seat) !== null) return 'slap';
  if (throwTargetOf(level, state, seat) !== null) return 'throw';
  if (player.item !== null) return hitchOf(level, state, player.item, seat) ?? player.item;
  return 'gesture';
}

export type GroundAhead = 'drop' | 'uphill' | 'leap';

export function groundAhead(level: Level, { x, z }: Pick<PlayerState, 'x' | 'z'>): GroundAhead | null {
  const here = cellAt(level.size, x, z);
  if (here < 0) return null;
  const around = SIDES.filter((side) => hasPassage(level, here, side)).map((side) => neighbour(level.size, here, side));
  if (level.drops.some(({ from }) => from === here || (around.includes(from) && level.heights[from] >= level.heights[here]))) return 'drop';
  if (level.streams.some(({ kind, cell }) => kind === 'leap' && around.includes(cell))) return 'leap';
  return around.some((cell) => level.heights[cell] > level.heights[here]) ? 'uphill' : null;
}

export interface NearbyHazard {
  index: number;
  kind: string;
  distance: number;
  across: number;
  stage: HazardStage;
  isTraveller: boolean;
  isAbout: boolean;
}

function stageOf(hazard: Hazard, state: MatchState, index: number): HazardStage {
  return isHazardCalm(state, index) ? 'idle' : hazardPose(hazard, hazardTick(state, index)).stage;
}

export function hazardsAround(level: Level, state: MatchState, player: PlayerState, reach: number): NearbyHazard[] {
  const movers = new Map(state.movers.map((mover) => [mover.hazard, mover]));
  return level.hazards.flatMap((hazard, index) => {
    const mover = movers.get(index);
    const { x, z } = mover ?? { x: centreX(level.size, hazard.cell), z: centreZ(level.size, hazard.cell) };
    const across = x - player.x;
    const distance = lengthOf(across, z - player.z);
    if (distance >= reach) return [];
    const isTraveller = hazard.track.length > 0;
    const isAbout = !isTraveller || (mover !== undefined && isOnTheRoad(mover, hazardPose(hazard, hazardTick(state, index))));
    return [{ index, kind: shownAs(level.map, kindOf(hazard)), distance, across, stage: stageOf(hazard, state, index), isTraveller, isAbout }];
  });
}

export function helpersAround(level: Level, player: PlayerState, reach: number): string[] {
  return level.helpers.filter(({ cell }) => isNear(level, player, cell, reach)).map(({ kind }) => kind);
}
