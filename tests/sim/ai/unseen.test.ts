import { expect, it } from 'vitest';
import { botInput, createBot } from '../../../src/sim/ai/bots';
import { isRemembered } from '../../../src/sim/ai/mind';
import { isInSight } from '../../../src/sim/ai/view';
import { skipOverview, stepMatch, createMatch } from '../../../src/sim/match';
import { generateLevel } from '../../../src/sim/maze/generate';
import { centreX, centreZ } from '../../../src/sim/space';
import { MAZE } from '../../../src/sim/tuning';
import type { Difficulty, Level } from '../../../src/sim/types';
import { roundOf } from '../../../tools/balance/rounds';

const SEEDS = 12;
const MARGIN = MAZE.cell * 2;

function withCellsChanged(level: Level, isHidden: (cell: number) => boolean): Level {
  return {
    ...level,
    open: level.open.map((sides, cell) => (isHidden(cell) ? sides ^ 0b1111 : sides)),
    passages: level.passages.map((sides, cell) => (isHidden(cell) ? sides ^ 0b1111 : sides)),
    hazards: level.hazards.map((hazard) =>
      isHidden(hazard.cell) && hazard.track.length === 0
        ? { ...hazard, variant: hazard.variant === 'gate' ? 'spikes' : 'gate', kind: 'centola', offset: 0 }
        : hazard,
    ),
    weapons: level.weapons.map((cell) => (isHidden(cell) ? level.territory.den : cell)),
  };
}

it.each(['easy', 'normal', 'hard'] as const)(
  'a %s rival decides the same whatever lies in the cells it has neither seen nor remembers',
  (difficulty: Difficulty) => {
    let compared = 0;
    let changedCells = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const level = generateLevel(difficulty, seed, roundOf(seed));
      const state = createMatch(level, { players: 1 });
      skipOverview(state);
      const mind = createBot(level, difficulty, 0);
      while (!state.over && state.tick < 3600) {
        const input = botInput(level, state, 0, mind);
        stepMatch(level, state, [input]);
        if (state.tick < 0 || state.tick % 300 !== 0 || state.over) continue;
        const [player] = state.players;
        const isHidden = (cell: number): boolean => {
          const nearX = centreX(level.size, cell) + Math.sign(player.x - centreX(level.size, cell)) * MARGIN;
          const nearZ = centreZ(level.size, cell) + Math.sign(player.z - centreZ(level.size, cell)) * MARGIN;
          return !isRemembered(mind, cell) && !isInSight(level, player, nearX, nearZ);
        };
        const other = withCellsChanged(level, isHidden);
        changedCells += Array.from(level.open, (_, cell) => cell).filter(isHidden).length;
        const [mindA, mindB] = [structuredClone(mind), structuredClone(mind)];
        const [stateA, stateB] = [structuredClone(state), structuredClone(state)];
        for (let tick = 0; tick < 20; tick++) {
          const inputA = botInput(level, stateA, 0, mindA);
          expect(botInput(other, stateB, 0, mindB)).toEqual(inputA);
          stepMatch(level, stateA, [inputA]);
          stepMatch(level, stateB, [inputA]);
          compared += 1;
        }
      }
    }
    expect(compared).toBeGreaterThan(500);
    expect(changedCells).toBeGreaterThan(5000);
  },
);
