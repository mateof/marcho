import { mechanicOf } from '../hazards';
import { stepsTo } from '../maze/distances';
import { nextRandom } from '../random';
import { lengthOf } from '../math';
import { placeInStream } from '../ground';
import { isCarried, isExposed, placeInHazard } from '../setbacks';
import { cellAt } from '../space';
import type { Level, MatchState, PlayerState } from '../types';
import { grant, isHarmed } from './effects';
import { MAZE, PLAYER, STREAM } from '../tuning';
import { TRICK_LIMITS, TRICKS } from './tables';
import type { Blow, TrickId, Tricks, Verdict } from './types';

const TICK_SEED = 86028121;
const PLACE_SEED = 49979687;

export function isNearAnExit(level: Level, cell: number): boolean {
  const ends = level.exits.map((exit) => exit.cell);
  return stepsTo({ size: level.size, open: level.passages }, ends)[cell] <= TRICK_LIMITS.cellsFromExit;
}

function isAmongHazards(level: Level, { x, z }: PlayerState, cell: number): boolean {
  return level.hazardsNear[cell].some((index) => {
    const hazard = level.hazards[index];
    return hazard.track.length === 0 && Math.abs(placeInHazard(level, hazard, x, z).along) < mechanicOf(hazard.variant).reach;
  });
}

function isLeaping(level: Level, { x, z, vx, vz, airTicks }: PlayerState): boolean {
  if (airTicks === 0) return false;
  const speed = Math.max(PLAYER.speed, lengthOf(vx, vz));
  return level.streams.some((stream) => {
    if (stream.kind !== 'leap') return false;
    const { along, across } = placeInStream(level, stream, x, z);
    if (Math.abs(across) >= MAZE.cell / 2) return false;
    if (Math.abs(along) < STREAM.reach) return true;
    const heading = Math.sign(stream.axis === 'x' ? vx : vz);
    const tookOffAt = along * heading - speed * airTicks;
    const landsAt = along * heading + speed * (PLAYER.jumpTicks - airTicks);
    return heading !== 0 && tookOffAt < 0 && landsAt > -STREAM.reach;
  });
}

export function isFairVictim(level: Level, state: MatchState, index: number): boolean {
  const player = state.players[index];
  if (state.tick < TRICK_LIMITS.calmTicks || !isExposed(player) || player.bittenTicks > 0) return false;
  const cell = cellAt(level.size, player.x, player.z);
  return cell >= 0 && !isAmongHazards(level, player, cell) && !isLeaping(level, player) && !isNearAnExit(level, cell);
}

function hasHadEnough(state: MatchState, { hits }: Tricks, victim: number, trick: TrickId): boolean {
  const { guardTicks } = state.players[victim];
  const { mostHits, hitsWithin } = TRICK_LIMITS;
  const taken = hits.filter((hit) => hit.victim === victim);
  return (
    guardTicks > 0 ||
    isHarmed(state.players[victim]) ||
    taken.filter(({ tick }) => state.tick - tick < hitsWithin).length >= mostHits ||
    taken.some((hit) => hit.trick === trick && state.tick - hit.tick < TRICKS[trick].againTicks)
  );
}

export function watchTheFeet({ players, tick }: MatchState, { dancedAt, fellAt, landedAt }: Tricks): void {
  players.forEach(({ danceTicks, fall }, index) => {
    if (danceTicks > 0) dancedAt[index] = tick;
    if (fall === null) return;
    if (landedAt[index] < tick) fellAt[index] = tick;
    landedAt[index] = tick + 1;
  });
}

function hasJustDanced({ tick }: MatchState, { dancedAt }: Tricks, victim: number): boolean {
  return tick - dancedAt[victim] < TRICK_LIMITS.afterDanceTicks;
}

function hasJustLanded({ tick }: MatchState, { fellAt, landedAt }: Tricks, { victim, warnedAt = tick }: Blow): boolean {
  const { afterFallTicks } = TRICK_LIMITS;
  return tick - landedAt[victim] < afterFallTicks && fellAt[victim] - warnedAt < afterFallTicks;
}

export function canBeHit(level: Level, state: MatchState, tricks: Tricks, victim: number, trick: TrickId): boolean {
  if (TRICKS[trick].isJumped && state.players[victim].danceTicks > 0) return false;
  return isFairVictim(level, state, victim) && !hasHadEnough(state, tricks, victim, trick);
}

function judge(level: Level, state: MatchState, tricks: Tricks, blow: Blow): Verdict {
  const { victim, trick } = blow;
  const { airTicks, effects } = state.players[victim];
  const { isJumped, isStoppedByUmbrella } = TRICKS[trick];
  if (!isFairVictim(level, state, victim)) return 'unfair';
  if (isJumped && airTicks > 0) return 'jumped';
  if (isJumped && (hasJustDanced(state, tricks, victim) || hasJustLanded(state, tricks, blow))) return 'spared';
  if (hasHadEnough(state, tricks, victim, trick)) return 'spared';
  return isStoppedByUmbrella && effects.umbrella > 0 ? 'umbrella' : 'hit';
}

export function flipUmbrella(state: MatchState, index: number, trick: TrickId | 'gull'): void {
  state.players[index].effects.umbrella = 0;
  state.events.push({ type: 'umbrellaFlips', player: index, trick });
}

function apply(state: MatchState, { hits }: Tricks, { victim, by, trick }: Blow, verdict: Verdict): void {
  const player = state.players[victim];
  if (verdict === 'unfair') {
    if (player.mode === 'running' && player.effects.flame > 0 && !isCarried(player)) state.events.push({ type: 'flameGuards', player: victim, trick, by });
    return;
  }
  if (verdict === 'umbrella') {
    flipUmbrella(state, victim, trick);
    return;
  }
  if (verdict !== 'hit') {
    state.events.push({ type: 'trickMisses', player: victim, trick, by, why: verdict });
    return;
  }
  grant(player, TRICKS[trick].effect);
  player.guardTicks = TRICK_LIMITS.respiteTicks;
  hits.push({ tick: state.tick, victim, by, trick });
  state.events.push({ type: 'trick', player: victim, trick, by });
}

export function turnOf(state: MatchState, { seed }: Tricks, index: number): number {
  const { place } = state.players[index];
  return nextRandom({ seed: seed ^ Math.imul(state.tick + 1, TICK_SEED) ^ Math.imul(place + 1, PLACE_SEED) });
}

export function nearestOf(state: MatchState, tricks: Tricks, index: number, seats: readonly number[]): number | null {
  const { x, z } = state.players[index];
  const inOrder = seats
    .map((seat) => ({ seat, distance: lengthOf(state.players[seat].x - x, state.players[seat].z - z) }))
    .sort((a, b) => a.distance - b.distance || turnOf(state, tricks, a.seat) - turnOf(state, tricks, b.seat));
  return inOrder[0]?.seat ?? null;
}

export function landBlows(level: Level, state: MatchState, tricks: Tricks, blows: readonly Blow[]): Verdict[] {
  const turns = state.players.map((_, index) => turnOf(state, tricks, index));
  const verdicts = blows.map((blow) => judge(level, state, tricks, blow));
  const landing = blows
    .map((blow, index) => ({ ...blow, index }))
    .filter(({ index }) => verdicts[index] === 'hit' || verdicts[index] === 'umbrella')
    .sort((a, b) => a.distance - b.distance || turns[a.by] - turns[b.by] || turns[a.victim] - turns[b.victim]);
  const beaten = new Set<number>();
  const spent = new Set<number>();
  for (const { index, victim, body } of landing) {
    if (beaten.has(victim) || (body !== undefined && spent.has(body))) {
      verdicts[index] = 'spared';
      continue;
    }
    beaten.add(victim);
    if (body !== undefined) spent.add(body);
  }
  blows.forEach((blow, index) => {
    apply(state, tricks, blow, verdicts[index]);
    blow.settle?.(verdicts[index]);
  });
  return verdicts;
}
