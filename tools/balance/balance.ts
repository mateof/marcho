import { type HazardVariantId, HAZARD_VARIANTS, VARIANT_IDS } from '../../src/sim/hazards';
import { generateLevel } from '../../src/sim/maze/generate';
import { spreadOf } from '../../src/sim/maze/placeHazards';
import { TICK_RATE } from '../../src/sim/tuning';
import { DIFFICULTIES, type Difficulty, type Level, MAP_IDS, type RouteKind } from '../../src/sim/types';
import { measureCrossing } from './crossings';
import { cheapestSide, problemsOf } from './levels';
import { runRace } from './race';
import { ROUND_CYCLE, roundOf } from './rounds';
import { walkRoute } from './routes';

const [, , seedsWanted = '10000', ...names] = process.argv;
const difficulty = DIFFICULTIES.find((name) => names.includes(name)) ?? 'normal';
const map = MAP_IDS.find((name) => names.includes(name)) ?? 'porto';
const SEEDS = Number(seedsWanted);
const RACES = 120;
const WALKED_LEVELS = 180;
const KINDS: readonly RouteKind[] = ['short', 'middle', 'long'];

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function quantiles(values: readonly number[]): string {
  const sorted = [...values].sort((a, b) => a - b);
  return [0, 0.5, 0.95, 1].map((share) => sorted[Math.floor((sorted.length - 1) * share)]).join(' / ');
}

function studyLevels(): void {
  const attempts: number[] = [];
  const sides = [0, 0, 0, 0];
  const cells: Record<RouteKind, number[]> = { short: [], middle: [], long: [] };
  const hazards: Record<RouteKind, number[]> = { short: [], middle: [], long: [] };
  const spreads: number[] = [];
  let broken = 0;
  const started = process.cpuUsage().user;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const level = generateLevel(difficulty, seed, roundOf(seed), map);
    const problems = problemsOf(level);
    if (problems.length > 0) {
      broken += 1;
      console.log(`seed ${seed}: ${problems.join('; ')}`);
    }
    attempts.push(level.attempt + 1);
    sides[cheapestSide(level, 'normal')] += 1;
    spreads.push(Math.round((spreadOf(level.exits.map(({ costs }) => costs.normal)) * 1000)) / 10);
    for (const { kind, path, hazards: found } of level.exits) {
      cells[kind].push(path.length - 1);
      hazards[kind].push(found.length);
    }
  }
  const milliseconds = (process.cpuUsage().user - started) / 1000 / SEEDS;
  console.log(`${SEEDS} mazes, ${broken} broken, ${milliseconds.toFixed(1)} ms of CPU each`);
  console.log(`attempts ${quantiles(attempts)}; spread % ${quantiles(spreads)} (least / median / p95 / most)`);
  console.log(`best side for an average player: ${sides.map((count) => `${((count / SEEDS) * 100).toFixed(1)} %`).join(', ')}`);
  console.table(KINDS.map((kind) => ({ route: kind, cells: quantiles(cells[kind]), hazards: quantiles(hazards[kind]) })));
}

function walkRoutes(): void {
  const rounds = Array.from({ length: ROUND_CYCLE }, (_, round) =>
    Array.from({ length: WALKED_LEVELS / ROUND_CYCLE }, (_, index) => generateLevel(difficulty, index * ROUND_CYCLE + round + 1, round, map)),
  );
  const timesOf = (levels: readonly Level[], skill: Difficulty): number[] =>
    KINDS.map((kind) =>
      mean(
        levels.flatMap((level) =>
          level.exits.flatMap((route, exit) =>
            route.kind === kind ? [walkRoute(level, { exit, skill, withChaser: true, seat: level.seed }) / TICK_RATE] : [],
          ),
        ),
      ),
    );
  const rows = DIFFICULTIES.map((skill) => {
    const times = timesOf(rounds.flat(), skill);
    const seconds = Object.fromEntries(KINDS.map((kind, index) => [kind, times[index].toFixed(1)]));
    return { player: skill, ...seconds, 'spread %': (spreadOf(times) * 100).toFixed(1) };
  });
  console.log('seconds to walk each route knowing the way');
  console.table(rows);
  console.log('the same for an average player, by round');
  console.table(
    rounds.map((levels, round) => {
      const times = timesOf(levels, 'normal');
      const seconds = Object.fromEntries(KINDS.map((kind, index) => [kind, times[index].toFixed(1)]));
      return { round, cast: levels[0].cast.join(' '), ...seconds, 'spread %': (spreadOf(times) * 100).toFixed(1) };
    }),
  );
}

function raceRivals(): void {
  const times: number[] = [];
  const totals = { stuns: 0, shoves: 0, caught: 0, bites: 0, knots: 0, centres: 0, defeats: 0 };
  const exits: Record<RouteKind, number> = { short: 0, middle: 0, long: 0 };
  const changes: number[] = [];
  let unfinished = 0;
  for (let seed = 1; seed <= RACES; seed++) {
    const level = generateLevel(difficulty, seed, roundOf(seed), map);
    const { state, changesOfMind, ...counts } = runRace(level, [difficulty]);
    for (const key of ['stuns', 'shoves', 'caught', 'bites', 'knots', 'centres', 'defeats'] as const) totals[key] += counts[key];
    changes.push(...changesOfMind);
    const [{ finishedAt, exit }] = state.players;
    if (finishedAt === null || exit === null) {
      unfinished += 1;
      continue;
    }
    times.push(Math.round(finishedAt / TICK_RATE));
    exits[level.exits[exit].kind] += 1;
  }
  console.log(`${RACES} lone rivals: seconds ${quantiles(times)}, ${unfinished} still inside at the limit`);
  console.log(`changes of exit ${quantiles(changes)}`);
  console.log(`exits ${JSON.stringify(exits)}, setbacks ${JSON.stringify(totals)}`);
}

function studyCrossings(): void {
  const describe = (variant: HazardVariantId, skill: Difficulty): string => {
    const measured = measureCrossing(variant, skill, 6);
    const recorded = HAZARD_VARIANTS[variant].costs[skill];
    return `${measured.delay} / ${measured.fails} (${recorded.delay} / ${recorded.fails})`;
  };
  console.log('ticks lost and failures per crossing, measured (recorded)');
  console.table(
    VARIANT_IDS.map((variant) => ({
      variant,
      ...Object.fromEntries(DIFFICULTIES.map((skill) => [skill, describe(variant, skill)])),
    })),
  );
}

console.log(`\n== ${map}, ${difficulty}`);
studyLevels();
walkRoutes();
raceRivals();
if (difficulty === 'normal') studyCrossings();
