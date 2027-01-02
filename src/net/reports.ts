import type { Level, MatchState } from '../sim/types';

export const CHECK_EVERY = 600;

export interface Check {
  seed: number;
  tick: number;
  hash: string;
}

export interface PlayerResult {
  x: number;
  z: number;
  exit: number | null;
  finishedAt: number | null;
}

export interface RaceResult {
  seed: number;
  tick: number;
  players: readonly PlayerResult[];
}

const FARTHEST = 1000;

const isWhole = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const isPlace = (value: unknown): value is number => typeof value === 'number' && Math.abs(value) < FARTHEST;

export function readCheck(value: unknown): Check | null {
  const { seed, tick, hash } = (value ?? {}) as Partial<Check>;
  return isWhole(seed) && isWhole(tick) && tick % CHECK_EVERY === 0 && typeof hash === 'string' && /^[0-9a-f]{8}$/.test(hash) ? { seed, tick, hash } : null;
}

function readPlayer(value: unknown): PlayerResult | null {
  const { x, z, exit = null, finishedAt = null } = (value ?? {}) as Partial<PlayerResult>;
  if (!isPlace(x) || !isPlace(z) || (exit !== null && !isWhole(exit)) || (finishedAt !== null && !isWhole(finishedAt))) return null;
  return { x, z, exit, finishedAt };
}

export function readResult(value: unknown, seats: number): RaceResult | null {
  const { seed, tick, players } = (value ?? {}) as Partial<RaceResult>;
  if (!isWhole(seed) || !Number.isSafeInteger(tick) || !Array.isArray(players) || players.length !== seats) return null;
  const read = players.map(readPlayer).filter((player) => player !== null);
  return read.length === seats ? { seed, tick: tick as number, players: read } : null;
}

export function resultOf(seed: number, { tick, players }: MatchState): RaceResult {
  return { seed, tick, players: players.map(({ x, z, exit, finishedAt }) => ({ x, z, exit, finishedAt })) };
}

export function isSameResult(one: RaceResult, other: RaceResult): boolean {
  return JSON.stringify([one.tick, one.players]) === JSON.stringify([other.tick, other.players]);
}

export function takeResult({ exits }: Level, state: MatchState, { tick, players }: RaceResult): void {
  state.tick = tick;
  state.over = true;
  state.players.forEach((player, seat) => {
    const { exit, ...rest } = players[seat];
    Object.assign(player, rest, { exit: exit !== null && exit < exits.length ? exit : null });
  });
}
