import { lengthOf } from '../math';
import { isCarried } from '../setbacks';
import { cellAt } from '../space';
import type { Level, MatchState, PlayerState } from '../types';
import { canBeHit, isNearAnExit, nearestOf } from './blows';
import { endEffect, grant } from './effects';
import { brokenFloor } from './lines';
import { startShaking } from './shakes';
import { CLOUD, EFFECTS, WARN_TICKS } from './tables';
import type { Blow, Cloud, Threat, Tricks } from './types';

function distanceBetween({ players }: MatchState, one: number, other: number): number {
  return lengthOf(players[one].x - players[other].x, players[one].z - players[other].z);
}

function nearestRival(state: MatchState, index: number): number | null {
  const rivals = Array.from(state.players.keys()).filter((seat) => seat !== index && state.players[seat].mode !== 'out');
  return nearestOf(state, state.tricks!, index, rivals);
}

function threaten(state: MatchState, trick: 'orballo' | 'tinta', by: number, victim: number): void {
  const { x, z } = state.players[victim];
  state.tricks!.threats.push({ trick, by, victim, x, z, ticksLeft: WARN_TICKS[trick], isDodged: false });
  state.events.push({ type: 'trickWarns', player: victim, trick, by });
}

export function hasRivalsInside({ players }: MatchState, index: number): boolean {
  return players.some(({ mode }, seat) => seat !== index && mode !== 'out');
}

export function sendCloud(_level: Level, state: MatchState, index: number): Blow[] | null {
  const victim = nearestRival(state, index);
  if (victim === null) return null;
  threaten(state, 'orballo', index, victim);
  return [];
}

export function squirtInk(_level: Level, state: MatchState, index: number): Blow[] | null {
  if (!hasRivalsInside(state, index)) return null;
  state.players.forEach(({ mode }, victim) => {
    if (victim !== index && mode !== 'out') threaten(state, 'tinta', index, victim);
  });
  return [];
}

function settleOver(state: MatchState, tricks: Tricks, by: number, holder: number, from: number | null, ticksLeft: number): void {
  tricks.cloud = { by, holder, from, staysUntil: state.tick + CLOUD.returnTicks, ticksLeft };
  state.players[holder].effects.drizzled = ticksLeft;
}

export function burstCloud(state: MatchState, tricks: Tricks, { by, victim }: Threat): Blow[] {
  return [
    {
      victim,
      by,
      trick: 'orballo',
      distance: distanceBetween(state, by, victim),
      settle: (verdict) => {
        if (verdict === 'hit') settleOver(state, tricks, by, victim, null, EFFECTS.drizzled.ticks);
      },
    },
  ];
}

export function burstInk(state: MatchState, tricks: Tricks, { by, victim }: Threat): Blow[] {
  return [{ victim, by, trick: 'tinta', distance: distanceBetween(state, by, victim), settle: (verdict) => startShaking(tricks, victim, verdict) }];
}

function passItOn(level: Level, state: MatchState, tricks: Tricks, cloud: Cloud): Blow[] {
  const { by, holder, from, staysUntil, ticksLeft } = cloud;
  const victim = nearestRival(state, holder);
  if (victim === null || distanceBetween(state, holder, victim) >= CLOUD.passReach) return [];
  if ((victim === from && state.tick < staysUntil) || !canBeHit(level, state, tricks, victim, 'orballo')) return [];
  return [
    {
      victim,
      by,
      trick: 'orballo',
      distance: distanceBetween(state, holder, victim),
      settle: (verdict) => {
        if (verdict !== 'hit' && verdict !== 'umbrella') return;
        endEffect(state, holder, 'drizzled');
        tricks.cloud = null;
        if (verdict === 'umbrella') return;
        settleOver(state, tricks, by, victim, holder, ticksLeft);
        state.events.push({ type: 'cloudPasses', player: victim, from: holder });
      },
    },
  ];
}

function wetTheFloor(state: MatchState, tricks: Tricks): void {
  for (const puddle of tricks.puddles) puddle.ticksLeft -= 1;
  tricks.puddles = tricks.puddles.filter(({ ticksLeft }) => ticksLeft > 0);
  for (const player of state.players) {
    if (player.mode !== 'running' || player.airTicks > 0) continue;
    if (tricks.puddles.some(({ x, z }) => lengthOf(player.x - x, player.z - z) < CLOUD.puddleRadius)) grant(player, 'wet');
  }
}

function leavePuddle(level: Level, { puddles }: Tricks, holder: PlayerState): void {
  const { x, z } = holder;
  const cell = cellAt(level.size, x, z);
  if (cell < 0 || isCarried(holder) || brokenFloor(level).includes(cell) || isNearAnExit(level, cell)) return;
  if (puddles.every((puddle) => lengthOf(puddle.x - x, puddle.z - z) >= CLOUD.puddleGap)) puddles.push({ x, z, ticksLeft: CLOUD.puddleTicks });
}

export function drift(level: Level, state: MatchState, tricks: Tricks): Blow[] {
  wetTheFloor(state, tricks);
  const { cloud } = tricks;
  if (cloud === null) return [];
  const holder = state.players[cloud.holder];
  cloud.ticksLeft -= 1;
  if (cloud.ticksLeft <= 0 || holder.effects.drizzled === 0 || holder.mode === 'out') {
    tricks.cloud = null;
    return [];
  }
  leavePuddle(level, tricks, holder);
  return isCarried(holder) ? [] : passItOn(level, state, tricks, cloud);
}
