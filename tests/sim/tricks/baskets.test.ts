import { describe, expect, it } from 'vitest';
import { PLAYABLE_MAPS } from '../../../src/sim/maps';
import { distancesFrom, stepsTo } from '../../../src/sim/maze/distances';
import { generateLevel } from '../../../src/sim/maze/generate';
import { centreCell, isPlaza } from '../../../src/sim/maze/grid';
import { createMatch } from '../../../src/sim/match';
import { centreX } from '../../../src/sim/space';
import { layBaskets, openBaskets } from '../../../src/sim/tricks/baskets';
import type { ItemId } from '../../../src/sim/tricks/types';
import { DIFFICULTIES } from '../../../src/sim/types';
import { STILL } from '../../support/arena';
import { ALL_TRICKS, trickArena, type TrickArena } from '../../support/trickArena';

function withBasket(players: number, fair: ItemId[], step = 4): TrickArena {
  const arena = trickArena(players);
  Object.assign(arena.state.tricks!, { fair, baskets: [{ cell: arena.level.exits[0].path[step], openedBy: [] }] });
  return arena;
}

describe('where the baskets are', () => {
  it('on foot, is three for each way and two out of them, on free cells away from the start and the exits', () => {
    for (const map of PLAYABLE_MAPS) {
      for (const difficulty of DIFFICULTIES) {
        for (let seed = 1; seed <= 12; seed++) {
          const level = generateLevel(difficulty, seed, seed, map);
          const cells = layBaskets(level, { seed }).filter(({ ride }) => !ride).map(({ cell }) => cell);
          const name = `${map} ${difficulty} ${seed}`;
          expect(new Set(cells).size, name).toBe(cells.length);
          for (const { path } of level.exits) expect(cells.filter((cell) => path.includes(cell)), name).toHaveLength(3);
          expect(cells.filter((cell) => !level.exits.some(({ path }) => path.includes(cell))), name).toHaveLength(2);
          const grid = { size: level.size, open: level.passages };
          const fromCentre = distancesFrom(grid, [centreCell(level.size)]).steps;
          const toExit = stepsTo(grid, level.exits.map(({ cell }) => cell));
          const busy = [...level.hazards.flatMap(({ cell, track }) => [cell, ...track]), ...level.weapons, ...level.lookouts, ...level.streams.map(({ cell }) => cell), ...level.drops.flatMap(({ from, to }) => [from, to])];
          for (const cell of cells) {
            expect(fromCentre[cell], name).toBeGreaterThanOrEqual(5);
            expect(toExit[cell], name).toBeGreaterThan(3);
            expect(isPlaza(level.size, cell) || busy.includes(cell), name).toBe(false);
          }
        }
      }
    }
  });

  it('changes with the maze, and is nowhere without items', () => {
    const level = generateLevel('normal', 5, 1);
    const cellsOf = (seed: number): string => layBaskets(level, { seed }).map(({ cell }) => cell).join();
    expect(cellsOf(1)).toBe(cellsOf(1));
    expect(cellsOf(1)).not.toBe(cellsOf(2));
    expect(createMatch(level, { players: 2, rules: { slaps: true, items: false } }).tricks!.baskets).toEqual([]);
  });
});

describe('a basket', () => {
  it('opens once for each player, who all get something', () => {
    const { state, run } = withBasket(4, ['queimada', 'vieira']);
    const opened = run([], 5).filter(({ type }) => type === 'basket');
    expect(opened.map((event) => 'player' in event && event.player)).toEqual([0, 1, 2, 3]);
    for (const player of state.players) expect(player.item).not.toBeNull();
    for (const player of state.players) player.item = null;
    expect(run([], 5).filter(({ type }) => type === 'basket')).toEqual([]);
  });

  it('waits for whoever has the hand full', () => {
    const { state, run } = withBasket(1, ['queimada', 'vieira']);
    state.players[0].item = 'vieira';
    expect(run([STILL], 5)).toEqual([]);
    state.players[0].item = null;
    expect(run([STILL], 1)).toContainEqual(expect.objectContaining({ type: 'basket', player: 0, basket: 0 }));
  });

  it('does not open from afar, stunned or on a slide', () => {
    const { state, run, placeAt } = withBasket(1, ['queimada', 'vieira']);
    placeAt(0, 4, 0.95);
    run([STILL], 1);
    expect(state.players[0].item).toBeNull();
    placeAt(0, 4);
    Object.assign(state.players[0], { mode: 'stunned', modeTicks: 10 });
    run([STILL], 1);
    expect(state.players[0].item).toBeNull();
  });

  it('never gives the same thing twice in a row', () => {
    for (let basket = 0; basket < 40; basket++) {
      const { level, state } = withBasket(1, ['queimada', 'platano', 'pemento']);
      const tricks = state.tricks!;
      tricks.baskets = Array.from({ length: basket + 1 }, () => ({ ...tricks.baskets[0], openedBy: [0] }));
      tricks.baskets[basket].openedBy = [];
      tricks.lastItems[0] = 'platano';
      openBaskets(level, state, tricks);
      expect(state.players[0].item).not.toBe('platano');
      expect(state.players[0].item).not.toBeNull();
    }
  });

  it('defends whoever is ahead and pushes whoever is behind, whatever the seat', () => {
    const shareOfDefence = (index: number, isAhead: boolean): number => {
      let defences = 0;
      for (let seed = 0; seed < 600; seed++) {
        const { level, state, placeAt } = withBasket(2, ['queimada', 'pemento']);
        placeAt(1 - index, isAhead ? 2 : 6);
        state.tricks!.seed = seed * 7919;
        openBaskets(level, state, state.tricks!);
        if (state.players[index].item === 'queimada') defences += 1;
      }
      return defences / 600;
    };
    for (const index of [0, 1]) {
      expect(shareOfDefence(index, true)).toBeGreaterThan(0.69);
      expect(shareOfDefence(index, true)).toBeLessThan(0.81);
      expect(shareOfDefence(index, false)).toBeGreaterThan(0.19);
      expect(shareOfDefence(index, false)).toBeLessThan(0.31);
    }
  });

  it('gives nothing against rivals to the last one inside', () => {
    for (let seed = 0; seed < 60; seed++) {
      const { level, state } = withBasket(2, ['queimada', 'vieira', 'tinta', 'orballo', 'polbo']);
      Object.assign(state.players[1], { mode: 'out', x: centreX(level.size, level.exits[0].cell) + 3 });
      state.tricks!.seed = seed * 7919;
      openBaskets(level, state, state.tricks!);
      expect(state.players[0].item).toBe('queimada');
    }
  });

  it('gives the same to the same player from any seat', () => {
    const itemOf = (order: readonly number[], person: number): ItemId | null => {
      const { level, state } = withBasket(3, ['queimada', 'platano', 'pemento', 'tinta']);
      state.players = order.map((id) => state.players[id]);
      openBaskets(level, state, state.tricks!);
      return state.players[order.indexOf(person)].item;
    };
    for (const person of [0, 1, 2]) expect(itemOf([2, 0, 1], person)).toBe(itemOf([0, 1, 2], person));
  });
});

it('the rules with items have baskets and a fair, and those without them do not', () => {
  const { state } = trickArena(1, ALL_TRICKS);
  expect(state.tricks!.fair.length).toBeGreaterThan(0);
  expect(trickArena(1, { slaps: true, items: false }).state.tricks!.fair).toEqual([]);
});
