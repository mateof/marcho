import { HAZARD_VARIANTS, hazardTick, hazardTouches, isHazardActive, isHazardCalm, mechanicOf } from './hazards';
import { isWading } from './ground';
import { lengthOf } from './math';
import { heightOf } from './player';
import { grab, isExposed, placeInHazard, punish } from './setbacks';
import { cellAt, centreX, centreZ } from './space';
import { BOOST, DOGS, GULLS, PENALTY, PIPER, PLAYER, STREAM } from './tuning';
import { boostOf, burdenOf } from './tricks/effects';
import type { Level, MatchState, PlayerState } from './types';

const LOAF_REACH = 0.4;
const NOTICED_PACE = 0.08;

function hazardWith(
  level: Level,
  player: PlayerState,
  trait: 'drag' | 'isGreeter',
): { hazard: number; along: number } | null {
  const cell = cellAt(level.size, player.x, player.z);
  if (cell < 0) return null;
  for (const hazard of level.hazardsNear[cell]) {
    const mechanic = mechanicOf(level.hazards[hazard].variant);
    if (!mechanic[trait]) continue;
    const { along } = placeInHazard(level, level.hazards[hazard], player.x, player.z);
    if (Math.abs(along) < mechanic.reach) return { hazard, along };
  }
  return null;
}

export function paceOf(level: Level, player: PlayerState): number {
  const sinking = player.airTicks > 0 ? null : hazardWith(level, player, 'drag');
  const drag = sinking ? mechanicOf(level.hazards[sinking.hazard].variant).drag! : null;
  return (
    Math.max(player.hasteTicks > 0 ? BOOST.hastePace : 1, boostOf(player)) *
    burdenOf(player) *
    (player.bittenTicks > 0 ? DOGS.bittenPace : 1) *
    (player.stainTicks > 0 ? GULLS.stainedPace : 1) *
    (drag?.pace ?? 1) *
    (isWading(level, player) ? STREAM.fordPace : 1)
  );
}

export function greet(level: Level, state: MatchState, index: number): boolean {
  const player = state.players[index];
  const near = hazardWith(level, player, 'isGreeter');
  if (!near) return false;
  if (!player.greeted.includes(near.hazard)) {
    player.greeted.push(near.hazard);
    player.hasteTicks = BOOST.hasteTicks;
  }
  state.events.push({ type: 'greet', player: index, hazard: near.hazard });
  return true;
}

export function askForMusic(level: Level, state: MatchState, index: number): boolean {
  const player = state.players[index];
  const helper = level.helpers.findIndex(
    ({ kind, cell }) =>
      kind === 'farruco' &&
      lengthOf(player.x - centreX(level.size, cell), player.z - centreZ(level.size, cell)) < PIPER.reach,
  );
  if (helper < 0) return false;
  if (state.helpersReadyAt[helper] > state.tick) {
    state.events.push({ type: 'gesture', player: index });
    return true;
  }
  const { cell } = level.helpers[helper];
  player.danceTicks = PIPER.danceTicks;
  state.helpersReadyAt[helper] = state.tick + PIPER.restTicks;
  state.truces.push({
    helper,
    x: centreX(level.size, cell),
    z: centreZ(level.size, cell),
    radius: PIPER.radius,
    endsAt: state.tick + PIPER.truceTicks,
  });
  state.events.push({ type: 'truceStarts', player: index, helper });
  return true;
}

function awaitGreeting(level: Level, state: MatchState, index: number): void {
  const player = state.players[index];
  const near = hazardWith(level, player, 'isGreeter');
  if (!near || player.greeted.includes(near.hazard) || isHazardCalm(state, near.hazard)) {
    player.greetTicks = 0;
    return;
  }
  const { hazard, along } = near;
  if (player.greetTicks === 0) player.greetSide = along < 0 ? -1 : 1;
  player.greetTicks += 1;
  const { reach } = mechanicOf(level.hazards[hazard].variant);
  const isLeaving = -along * player.greetSide > reach * BOOST.greetLimit;
  if (!isLeaving && player.greetTicks < BOOST.greetTicks) return;
  player.greetTicks = 0;
  grab(state, index, hazard, PENALTY.stunTicks, player.x, player.z);
}

function sink(level: Level, state: MatchState, index: number): void {
  const player = state.players[index];
  const near = player.airTicks > 0 ? null : hazardWith(level, player, 'drag');
  if (!near || isHazardCalm(state, near.hazard)) {
    player.sinkTicks = 0;
    return;
  }
  player.sinkTicks += 1;
  if (player.sinkTicks < mechanicOf(level.hazards[near.hazard].variant).drag!.biteTicks) return;
  player.sinkTicks = 0;
  punish(level, state, index, near.hazard, near.along);
}

function takeLoaf(level: Level, state: MatchState, index: number, hazard: number, along: number): void {
  const player = state.players[index];
  const { variant } = level.hazards[hazard];
  if (!HAZARD_VARIANTS[variant].givesLoaf || Math.abs(along) > LOAF_REACH) return;
  if (player.airTicks === 0 || player.armed || state.tick < player.loafReadyAt) return;
  if (!isHazardActive(level.hazards[hazard], hazardTick(state, hazard))) return;
  player.armed = true;
  player.carries = 'loaf';
  player.loafReadyAt = state.tick + BOOST.loafEvery;
  state.events.push({ type: 'loaf', player: index, hazard });
}

export function meetHazards(level: Level, state: MatchState, index: number): void {
  const player = state.players[index];
  if (!isExposed(player)) return;
  awaitGreeting(level, state, index);
  if (isExposed(player)) sink(level, state, index);
  const isMoving = player.airTicks > 0 || lengthOf(player.vx, player.vz) > PLAYER.speed * NOTICED_PACE;
  for (const hazardIndex of level.hazardsNear[cellAt(level.size, player.x, player.z)]) {
    if (!isExposed(player)) return;
    const hazard = level.hazards[hazardIndex];
    if (mechanicOf(hazard.variant).isSolid || isHazardCalm(state, hazardIndex)) continue;
    const { along, across } = placeInHazard(level, hazard, player.x, player.z);
    const height = heightOf(player.airTicks);
    if (hazardTouches(hazard, hazardTick(state, hazardIndex), along, across, height, isMoving)) {
      punish(level, state, index, hazardIndex, along);
    } else takeLoaf(level, state, index, hazardIndex, along);
  }
}
