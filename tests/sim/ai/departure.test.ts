import { expect, it } from 'vitest';
import { botInput, createBot } from '../../../src/sim/ai/bots';
import { stepMatch } from '../../../src/sim/match';
import { lengthOf } from '../../../src/sim/math';
import { MAZE, PLAYER } from '../../../src/sim/tuning';
import type { Difficulty } from '../../../src/sim/types';
import { sceneIn } from '../../support/scene';

const SEEDS = 12;
const RIVALS = 3;

interface Departure {
  tick: number;
  waysFaced: number;
}

function departuresOf(difficulty: Difficulty, seed: number): Departure[] {
  const { level, state, players } = sceneIn(difficulty, seed, 0, RIVALS);
  const minds = players.map((_, seat) => createBot(level, difficulty, seat + 1));
  const starts = players.map(({ x, z }) => ({ x, z }));
  const faced = players.map(() => new Set<string>());
  const departures = players.map((): Departure | null => null);
  while (departures.some((departure) => departure === null)) {
    stepMatch(level, state, minds.map((mind, seat) => botInput(level, state, seat, mind)));
    players.forEach((player, seat) => {
      if (departures[seat]) return;
      faced[seat].add(`${Math.round(player.facingX)},${Math.round(player.facingZ)}`);
      if (lengthOf(player.x - starts[seat].x, player.z - starts[seat].z) < MAZE.cell / 4) return;
      departures[seat] = { tick: state.tick, waysFaced: faced[seat].size };
    });
  }
  return departures.map((departure) => departure!);
}

it('on easy the rivals leave one after another and look around meanwhile, so nobody seems frozen or broken', () => {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const departures = departuresOf('easy', seed);
    expect(new Set(departures.map(({ tick }) => tick)).size, `seed ${seed}`).toBe(RIVALS);
    for (const { tick, waysFaced } of departures) {
      expect(tick).toBeGreaterThanOrEqual(180);
      expect(tick).toBeLessThan(540);
      expect(waysFaced).toBeGreaterThanOrEqual(3);
    }
  }
});

it.each(['easy', 'normal', 'hard'] as const)('a %s rival strolls through clear corridors slower than a person can run', (difficulty) => {
  const { level, state, players } = sceneIn(difficulty, 3, 0);
  const [player] = players;
  const mind = createBot(level, difficulty, 0);
  const paces: number[] = [];
  while (state.tick < 1800 && !state.over) {
    stepMatch(level, state, [botInput(level, state, 0, mind)]);
    const isFree = mind.crossing === null && mind.encounter === null && mind.alarmedAt === null;
    if (isFree && player.mode === 'running' && player.airTicks === 0) paces.push(lengthOf(player.vx, player.vz) / PLAYER.speed);
  }
  const walking = paces.filter((pace) => pace > 0.3).sort((a, b) => a - b);
  const median = walking[Math.floor(walking.length / 2)];
  expect(median).toBeGreaterThan(0.55);
  expect(median).toBeLessThan(0.9);
});
