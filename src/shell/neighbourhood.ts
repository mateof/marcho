import { hazardPose, type HazardStage, HAZARD_VARIANTS } from '../sim/hazards';
import { lengthOf } from '../sim/math';
import { centreX, centreZ } from '../sim/space';
import type { Side } from '../sim/maze/grid';
import type { Hazard, Level, MatchState, PlayerState, SimEvent } from '../sim/types';

interface ComingHazard {
  kind?: string;
  look?: number;
}

export interface Advice {
  points: Side;
  isSure: boolean;
}

interface ComingLevel {
  chaser?: string;
  helpers?: readonly { kind: string; cell: number }[];
  advice?: readonly Advice[];
}

interface ComingPlayer {
  heldBy?: number | null;
  greeted?: readonly number[];
  bittenTicks?: number;
  shouts?: number;
  carries?: string | null;
  adviceHeard?: number | null;
}

interface ComingState {
  movers?: readonly { hazard: number; x: number; z: number }[];
  hazardClocks?: readonly { delay: number; calmUntil: number }[];
  helpersReadyAt?: readonly number[];
}

export type HeardEvent =
  | SimEvent
  | { type: 'caught' | 'released' | 'greet' | 'shove' | 'loaf'; player: number; hazard: number }
  | { type: 'moverWarns'; hazard: number }
  | { type: 'bite' | 'letGo' | 'dogSits'; player: number }
  | { type: 'shout'; player: number; count: number }
  | { type: 'truceStarts'; player: number; helper: number }
  | { type: 'truceEnds'; helper: number }
  | { type: 'advice'; player: number; advice: number };

export type UseMeaning = 'shout' | 'greet' | 'playIt' | 'throw' | 'gesture';

export const SHOUTS_NEEDED = 3;
const TALKING_REACH = 2.8;
const DOG_REACH = 2.35;

export function kindOf(hazard: Hazard | undefined): string {
  if (!hazard) return '';
  return (hazard as ComingHazard).kind ?? HAZARD_VARIANTS[hazard.variant]?.mechanic ?? '';
}

export function lookOf(hazard: Hazard | undefined): number {
  return (hazard as ComingHazard | undefined)?.look ?? 0;
}

export function chaserOf(level: Level): string {
  return (level as ComingLevel).chaser ?? 'xabaril';
}

export function carriedBy(player: PlayerState): string | null {
  const { carries } = player as ComingPlayer;
  return carries === undefined ? (player.armed ? 'chestnut' : null) : carries;
}

export function isBitten(player: PlayerState): boolean {
  return ((player as ComingPlayer).bittenTicks ?? 0) > 0;
}

export function shoutsLeft(player: PlayerState): number {
  return Math.max(1, SHOUTS_NEEDED - ((player as ComingPlayer).shouts ?? 0));
}

export function isHeld(player: PlayerState): boolean {
  return typeof (player as ComingPlayer).heldBy === 'number';
}

function isNear(level: Level, player: PlayerState, cell: number, reach: number): boolean {
  return lengthOf(centreX(level.size, cell) - player.x, centreZ(level.size, cell) - player.z) < reach;
}

export function adviceAt(level: Level, index: number): Advice | null {
  return (level as ComingLevel).advice?.[index] ?? null;
}

export function isHearingAdvice(player: PlayerState): boolean {
  return typeof (player as ComingPlayer).adviceHeard === 'number';
}

export function isHunting(chaser: MatchState['chaser'], seat: number): boolean {
  const mode: string = chaser.mode;
  return chaser.target === seat && ['warning', 'chasing', 'biting'].includes(mode);
}

function canScareDogs(level: Level, { chaser }: MatchState, player: PlayerState): boolean {
  if (chaserOf(level) !== 'cans' || (chaser.mode !== 'warning' && chaser.mode !== 'chasing')) return false;
  return lengthOf(chaser.x - player.x, chaser.z - player.z) <= DOG_REACH;
}

export function meaningOfUse(level: Level, state: MatchState, player: PlayerState): UseMeaning {
  if (isBitten(player)) return 'shout';
  const greeted = (player as ComingPlayer).greeted ?? [];
  const waitsForGreeting = level.hazards.some(
    (hazard, index) => kindOf(hazard) === 'herminia' && !greeted.includes(index) && isNear(level, player, hazard.cell, TALKING_REACH),
  );
  if (waitsForGreeting) return 'greet';
  const helpers = (level as ComingLevel).helpers ?? [];
  const readyAt = (state as ComingState).helpersReadyAt ?? [];
  const piper = helpers.findIndex(({ kind, cell }) => kind === 'farruco' && isNear(level, player, cell, TALKING_REACH));
  if (piper >= 0) return (readyAt[piper] ?? state.tick) > state.tick ? 'gesture' : 'playIt';
  if (canScareDogs(level, state, player)) return 'shout';
  return carriedBy(player) ? 'throw' : 'gesture';
}

export interface NearbyHazard {
  index: number;
  kind: string;
  distance: number;
  across: number;
  stage: HazardStage | null;
}

function stageOf(hazard: Hazard, state: MatchState, index: number): HazardStage | null {
  if (!Object.hasOwn(HAZARD_VARIANTS, hazard.variant)) return null;
  const { delay, calmUntil } = (state as ComingState).hazardClocks?.[index] ?? { delay: 0, calmUntil: state.tick };
  return state.tick < calmUntil ? 'idle' : hazardPose(hazard, state.tick - delay).stage;
}

export function hazardsAround(level: Level, state: MatchState, player: PlayerState, reach: number): NearbyHazard[] {
  const movers = new Map((state as ComingState).movers?.map((mover) => [mover.hazard, mover]));
  return level.hazards.flatMap((hazard, index) => {
    const { x, z } = movers.get(index) ?? { x: centreX(level.size, hazard.cell), z: centreZ(level.size, hazard.cell) };
    const across = x - player.x;
    const distance = lengthOf(across, z - player.z);
    return distance < reach ? [{ index, kind: kindOf(hazard), distance, across, stage: stageOf(hazard, state, index) }] : [];
  });
}

export function helpersAround(level: Level, player: PlayerState, reach: number): string[] {
  return ((level as ComingLevel).helpers ?? []).filter(({ cell }) => isNear(level, player, cell, reach)).map(({ kind }) => kind);
}
