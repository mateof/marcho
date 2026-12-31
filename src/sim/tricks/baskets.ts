import { lengthOf } from '../math';
import { centreCell, isPlaza } from '../maze/grid';
import { distancesFrom, stepsTo } from '../maze/distances';
import { nextRandom, type RandomSource } from '../random';
import { isCarried } from '../setbacks';
import { cellAt, centreX, centreZ } from '../space';
import type { Level, MatchState } from '../types';
import { BASKETS, ITEMS, TRICK_LIMITS } from './tables';
import type { Basket, ItemId, Tricks } from './types';

const BASKET_SEED = 15485863;
const PLACE_SEED = 32452843;

function stepsToExits(level: Level): Int32Array {
  return stepsTo(
    { size: level.size, open: level.passages },
    level.exits.map(({ cell }) => cell),
  );
}

function pickOne(source: RandomSource, cells: readonly number[]): number {
  return cells[Math.floor(nextRandom(source) * cells.length)];
}

function takenCells(level: Level): Set<number> {
  return new Set([
    ...level.hazards.flatMap(({ cell, track }) => [cell, ...track]),
    ...level.drops.flatMap(({ from, to }) => [from, to]),
    ...level.streams.map(({ cell }) => cell),
    ...level.slides.flatMap(({ path }) => path),
    ...level.turbos.map(({ cell }) => cell),
    ...level.helpers.map(({ cell }) => cell),
    ...level.weapons,
    ...level.lookouts,
  ]);
}

export function layBaskets(level: Level, source: RandomSource): Basket[] {
  const { size, exits, passages } = level;
  const fromCentre = distancesFrom({ size, open: passages }, [centreCell(size)]).steps;
  const toExit = stepsToExits(level);
  const taken = takenCells(level);
  const isFree = (cell: number): boolean =>
    !taken.has(cell) && !isPlaza(size, cell) && fromCentre[cell] >= BASKETS.cellsFromCentre && toExit[cell] > TRICK_LIMITS.cellsFromExit;
  const cells: number[] = [];
  for (const { path } of exits) {
    const free = path.filter(isFree);
    const others = new Set(exits.flatMap((exit) => (exit.path === path ? [] : exit.path)));
    const share = free.length / BASKETS.onEachWay;
    for (let part = 0; part < BASKETS.onEachWay; part++) {
      const stretch = free.slice(Math.floor(part * share), Math.floor((part + 1) * share));
      const laid = path.filter((cell) => cells.includes(cell)).length;
      if (stretch.length === 0 || laid >= BASKETS.onEachWay || stretch.some((cell) => cells.includes(cell))) continue;
      const own = stretch.filter((cell) => !others.has(cell));
      cells.push(pickOne(source, own.length > 0 ? own : stretch));
    }
  }
  const ways = new Set(exits.flatMap(({ path }) => path));
  const aside = Array.from(passages.keys()).filter((cell) => isFree(cell) && !ways.has(cell));
  for (let count = 0; count < BASKETS.offTheWays && aside.length > 0; count++) {
    const cell = pickOne(source, aside);
    aside.splice(aside.indexOf(cell), 1);
    cells.push(cell);
  }
  return cells.map((cell) => ({ cell, openedBy: [] }));
}

function isAhead(level: Level, { players }: MatchState, index: number): boolean {
  const steps = stepsToExits(level);
  const left = players.map(({ mode, x, z }) => (mode === 'out' ? -1 : steps[cellAt(level.size, x, z)]));
  const others = left.filter((_, seat) => seat !== index);
  const nearer = others.filter((cells) => cells < left[index]).length;
  const even = others.filter((cells) => cells === left[index]).length;
  return nearer + even / 2 < others.length / 2;
}

function drawItem(level: Level, state: MatchState, tricks: Tricks, index: number, basket: number): ItemId | null {
  const isAlone = state.players.every(({ mode }, seat) => seat === index || mode === 'out');
  const fresh = tricks.fair.filter((item) => item !== tricks.lastItems[index]);
  const useful = fresh.filter((item) => !isAlone || !(ITEMS[item].isFar || ITEMS[item].group === 'distance'));
  const goes = isAhead(level, state, index) ? 'weightAhead' : 'weightBehind';
  const total = useful.reduce((sum, item) => sum + ITEMS[item][goes], 0);
  const seed = tricks.seed ^ Math.imul(basket + 1, BASKET_SEED) ^ Math.imul(state.players[index].place + 1, PLACE_SEED);
  let left = nextRandom({ seed }) * total;
  for (const item of useful) {
    left -= ITEMS[item][goes];
    if (left < 0) return item;
  }
  return null;
}

export function openBaskets(level: Level, state: MatchState, tricks: Tricks): void {
  const { size } = level;
  state.players.forEach((player, index) => {
    if (player.item !== null || player.mode !== 'running' || isCarried(player)) return;
    const found = tricks.baskets.findIndex(
      ({ cell, openedBy }) =>
        !openedBy.includes(index) && lengthOf(player.x - centreX(size, cell), player.z - centreZ(size, cell)) < BASKETS.reach,
    );
    const item = found < 0 ? null : drawItem(level, state, tricks, index, found);
    if (item === null) return;
    tricks.baskets[found].openedBy.push(index);
    tricks.lastItems[index] = item;
    player.item = item;
    state.events.push({ type: 'basket', player: index, basket: found, item });
  });
}
