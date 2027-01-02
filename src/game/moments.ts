import { type Place, placeOf } from '../render/actors/Players';
import { CLIFF, type GroundAt } from '../render/maze/ground';
import type { Snapshot } from '../render/WorldView';
import { reelSpot } from '../sim/player';
import type { TrickBody } from '../sim/tricks/types';
import type { ChaserState, Gull, Level, MatchState, Mover, PackMember, PlayerState } from '../sim/types';

const LONGEST_STEP = 1;
const LIFT_TICKS = 10;

export interface Moment {
  places: Place[];
  chaser: ChaserState;
  pack: PackMember[];
  movers: Mover[];
  gulls: Gull[];
  bodies: TrickBody[];
}

type Spot = Pick<PackMember, 'x' | 'z'>;

const between = (from: number, to: number, share: number): number => from + (to - from) * share;

function liftOnThread(level: Level, player: PlayerState, groundAt: GroundAt): number {
  const groundAfter = (ticks: number): number => {
    const { x, z } = reelSpot(level, player, player.modeTicks - ticks);
    return groundAt(x, z);
  };
  const gone = player.reelTicks - player.modeTicks;
  const ground = groundAfter(0);
  let highest = ground;
  for (let ahead = 1; ahead <= Math.min(LIFT_TICKS, player.modeTicks); ahead++) {
    const climb = Math.min(LIFT_TICKS, gone + ahead);
    highest = Math.max(highest, between(groundAfter(ahead - climb), groundAfter(ahead), (climb - ahead) / Math.max(1, climb - 1)));
  }
  return highest - ground;
}

export function momentOf(level: Level, { players, chaser, pack, movers, gulls, tricks }: MatchState, groundAt: GroundAt): Moment {
  const places = players.map((player, index) => {
    const place = placeOf(player, index);
    return player.mode === 'reeled' && level.drops.length > 0 ? { ...place, height: liftOnThread(level, player, groundAt) } : place;
  });
  return { places, chaser: { ...chaser }, pack: pack.map((dog) => ({ ...dog })), movers: [...movers], gulls: gulls.map((gull) => ({ ...gull })), bodies: (tricks?.bodies ?? []).map((body) => ({ ...body })) };
}

function onTheWay<Body extends Spot>(from: Spot | undefined, to: Body, share: number): Body {
  if (!from || Math.abs(to.x - from.x) + Math.abs(to.z - from.z) > LONGEST_STEP) return to;
  return { ...to, x: between(from.x, to.x, share), z: between(from.z, to.z, share) };
}

function gullOnTheWay(from: Gull, to: Gull, share: number): Gull {
  if (to.phase === 'away') return to;
  const isAppearing = from.phase === 'away';
  return { ...(isAppearing ? to : onTheWay(from, to, share)), ticksLeft: to.ticksLeft + 1 - share };
}

function placeOnTheWay(from: Place, to: Place, share: number, groundAt: GroundAt): Place {
  const [x, z] = [between(from.x, to.x, share), between(from.z, to.z, share)];
  const [start, end] = [groundAt(from.x, from.z), groundAt(to.x, to.z)];
  if (Math.abs(end - start) < CLIFF) return { x, z, height: between(from.height, to.height, share) };
  return { x, z, height: between(start + from.height, end + to.height, share) - groundAt(x, z) };
}

export function snapshotBetween(before: Moment, after: Moment, share: number, state: MatchState, groundAt: GroundAt): Snapshot {
  return {
    state,
    tick: state.tick + share - 1,
    places: after.places.map((place, index) => placeOnTheWay(before.places[index], place, share, groundAt)),
    chaser: onTheWay(before.chaser, after.chaser, share),
    pack: after.pack.map((dog, index) => onTheWay(before.pack[index], dog, share)),
    movers: after.movers.map((mover, index) => onTheWay(before.movers[index], mover, share)),
    gulls: after.gulls.map((gull, index) => gullOnTheWay(before.gulls[index], gull, share)),
    bodies: after.bodies.map((body) => onTheWay(before.bodies.find(({ id }) => id === body.id), body, share)),
  };
}
