import { mechanicOf } from '../hazards';
import { stepsTo } from '../maze/distances';
import { nextRandom } from '../random';
import { isExposed, placeInHazard } from '../setbacks';
import { cellAt } from '../space';
import type { Level, MatchState, PlayerState } from '../types';
import { grant, isHarmed } from './effects';
import { TRICK_LIMITS, TRICKS } from './tables';
import type { Blow, TrickId, Tricks, Verdict } from './types';

const PLACES = 4;

function isNearAnExit(level: Level, cell: number): boolean {
  const ends = level.exits.map((exit) => exit.cell);
  return stepsTo({ size: level.size, open: level.passages }, ends)[cell] <= TRICK_LIMITS.cellsFromExit;
}

function isAmongHazards(level: Level, { x, z }: PlayerState, cell: number): boolean {
  return level.hazardsNear[cell].some((index) => {
    const hazard = level.hazards[index];
    return hazard.track.length === 0 && Math.abs(placeInHazard(level, hazard, x, z).along) < mechanicOf(hazard.variant).reach;
  });
}

export function isFairVictim(level: Level, state: MatchState, index: number): boolean {
  const player = state.players[index];
  if (state.tick < TRICK_LIMITS.calmTicks || !isExposed(player) || player.bittenTicks > 0) return false;
  const cell = cellAt(level.size, player.x, player.z);
  return cell >= 0 && !isAmongHazards(level, player, cell) && !isNearAnExit(level, cell);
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

export function canBeHit(level: Level, state: MatchState, tricks: Tricks, victim: number, trick: TrickId): boolean {
  return isFairVictim(level, state, victim) && !hasHadEnough(state, tricks, victim, trick);
}

function judge(level: Level, state: MatchState, tricks: Tricks, { victim, trick }: Blow): Verdict {
  const { airTicks, effects } = state.players[victim];
  const { isJumped, isStoppedByUmbrella } = TRICKS[trick];
  if (!isFairVictim(level, state, victim)) return 'unfair';
  if (isJumped && airTicks > 0) return 'jumped';
  if (hasHadEnough(state, tricks, victim, trick)) return 'spared';
  return isStoppedByUmbrella && effects.umbrella > 0 ? 'umbrella' : 'hit';
}

export function flipUmbrella(state: MatchState, index: number, trick: TrickId | 'gull'): void {
  state.players[index].effects.umbrella = 0;
  state.events.push({ type: 'umbrellaFlips', player: index, trick });
}

function apply(state: MatchState, { hits }: Tricks, { victim, by, trick }: Blow, verdict: Verdict): void {
  if (verdict === 'unfair') return;
  if (verdict === 'umbrella') {
    flipUmbrella(state, victim, trick);
    return;
  }
  if (verdict !== 'hit') {
    state.events.push({ type: 'trickMisses', player: victim, trick, by, why: verdict });
    return;
  }
  const player = state.players[victim];
  grant(player, TRICKS[trick].effect);
  player.guardTicks = TRICK_LIMITS.respiteTicks;
  hits.push({ tick: state.tick, victim, by, trick });
  state.events.push({ type: 'trick', player: victim, trick, by });
}

export function turnOf(state: MatchState, { seed }: Tricks, index: number): number {
  const first = Math.floor(nextRandom({ seed: seed + state.tick }) * PLACES);
  return (state.players[index].place + first) % PLACES;
}

export function landBlows(level: Level, state: MatchState, tricks: Tricks, blows: readonly Blow[]): Verdict[] {
  const isBefore = (a: Blow, b: Blow): boolean =>
    a.distance === b.distance ? turnOf(state, tricks, a.by) < turnOf(state, tricks, b.by) : a.distance < b.distance;
  const judged = blows.map((blow) => judge(level, state, tricks, blow));
  const verdicts = blows.map((blow, index): Verdict => {
    const isLanding = judged[index] === 'hit' || judged[index] === 'umbrella';
    const isBeaten = blows.some(
      (other, rival) =>
        rival !== index &&
        other.victim === blow.victim &&
        (judged[rival] === 'hit' || judged[rival] === 'umbrella') &&
        (isBefore(other, blow) || (!isBefore(blow, other) && rival < index)),
    );
    return isLanding && isBeaten ? 'spared' : judged[index];
  });
  blows.forEach((blow, index) => apply(state, tricks, blow, verdicts[index]));
  return verdicts;
}
