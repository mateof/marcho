import { expect, it } from 'vitest';
import { botInput, createBot } from '../../../src/sim/ai/bots';
import { isRemembered } from '../../../src/sim/ai/mind';
import { type BotView, isInSight, observe } from '../../../src/sim/ai/view';
import { skipOverview, stepMatch, createMatch } from '../../../src/sim/match';
import { generateLevel } from '../../../src/sim/maze/generate';
import { centreX, centreZ } from '../../../src/sim/space';
import { MAZE } from '../../../src/sim/tuning';
import type { Difficulty, Level, MatchState } from '../../../src/sim/types';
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

function withStrangersChanged(level: Level, state: MatchState, shift: number): MatchState {
  const [player] = state.players;
  const isHidden = ({ x, z }: { x: number; z: number }): boolean => !isInSight(level, player, x, z);
  const elsewhere = (index: number): { x: number; z: number } => {
    let cell = (shift * 31 + index * 97) % level.open.length;
    while (!isHidden({ x: centreX(level.size, cell), z: centreZ(level.size, cell) })) cell = (cell + 1) % level.open.length;
    return { x: centreX(level.size, cell), z: centreZ(level.size, cell) };
  };
  const changed = structuredClone(state);
  if (isHidden(state.chaser)) {
    const mode = state.chaser.mode === 'chasing' ? 'asleep' : 'chasing';
    Object.assign(changed.chaser, elsewhere(0), { mode, target: null, facingX: 1, facingZ: 0 });
  }
  changed.pack = state.pack.map((dog, index) => (isHidden(dog) ? { ...dog, ...elsewhere(index + 1) } : dog));
  changed.movers = state.movers.map((mover, index) =>
    isHidden(mover) ? { ...mover, ...elsewhere(index + 3), isActive: !mover.isActive, facingX: -mover.facingX } : mover,
  );
  changed.gulls = state.gulls.map((gull, index) => {
    const isSeen = index === 0 && (gull.phase === 'fixed' || gull.phase === 'falling') && !isHidden(gull);
    return isSeen ? gull : { ...gull, ...elsewhere(index + 13), phase: index === 0 ? 'following' : 'fixed', ticksLeft: 7 };
  });
  changed.sky = { ...state.sky, nextAt: state.sky.nextAt + 77, passesLeft: 1 };
  changed.players = state.players.map((other, index) =>
    index > 0 && isHidden(other) ? { ...other, ...elsewhere(index + 9), armed: !other.armed, airTicks: 5, mode: 'stunned' } : other,
  );
  return changed;
}

function seenBesidesCells(level: Level, state: MatchState): Omit<BotView, 'look'> {
  const { look: _look, ...seen } = observe(level, state, 0);
  return seen;
}

it.each(['easy', 'normal', 'hard'] as const)(
  'a %s rival sees and decides the same whatever lies in the cells it has neither seen nor remembers, and whoever is out of its sight',
  (difficulty: Difficulty) => {
    let compared = 0;
    let changedCells = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const level = generateLevel(difficulty, seed, roundOf(seed));
      const state = createMatch(level, { players: 3 });
      skipOverview(state);
      const mind = createBot(level, difficulty, 0);
      const others = [1, 2].map((seat) => createBot(level, difficulty, seat));
      const isOut = (): boolean => state.players[0].mode === 'out';
      while (!state.over && !isOut() && state.tick < 3600) {
        const input = botInput(level, state, 0, mind);
        stepMatch(level, state, [input, ...others.map((other, index) => botInput(level, state, index + 1, other))]);
        if (state.tick < 0 || state.tick % 300 !== 0 || state.over || isOut()) continue;
        const [player] = state.players;
        const isHidden = (cell: number): boolean => {
          const nearX = centreX(level.size, cell) + Math.sign(player.x - centreX(level.size, cell)) * MARGIN;
          const nearZ = centreZ(level.size, cell) + Math.sign(player.z - centreZ(level.size, cell)) * MARGIN;
          return !isRemembered(mind, cell) && !isInSight(level, player, nearX, nearZ);
        };
        const other = withCellsChanged(level, isHidden);
        changedCells += Array.from(level.open, (_, cell) => cell).filter(isHidden).length;
        const [mindA, mindB] = [structuredClone(mind), structuredClone(mind)];
        const stateA = structuredClone(state);
        for (let tick = 0; tick < 20; tick++) {
          const inputA = botInput(level, stateA, 0, mindA);
          const changed = withStrangersChanged(level, stateA, tick);
          expect(seenBesidesCells(other, changed)).toEqual(seenBesidesCells(level, stateA));
          expect(botInput(other, changed, 0, mindB)).toEqual(inputA);
          stepMatch(level, stateA, [inputA]);
          compared += 1;
        }
      }
    }
    expect(compared).toBeGreaterThan(500);
    expect(changedCells).toBeGreaterThan(5000);
  },
);
