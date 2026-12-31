import { createBot, seatInputs } from '../../src/sim/ai/bots';
import type { BotMind } from '../../src/sim/ai/mind';
import { fingerprint } from '../../src/sim/fingerprint';
import { PLAYABLE_MAPS, UPCOMING_MAPS } from '../../src/sim/maps';
import { createMatch, IDLE_INPUT, phaseOf, skipOverview, stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { MATCH, TICK_RATE } from '../../src/sim/tuning';
import { DIFFICULTIES, type Difficulty, type Level, type MapId, type MatchState, type SimEvent } from '../../src/sim/types';
import { problemsOf } from '../balance/levels';
import { drawMap, MARKS, RIVAL_COLOURS, ROUTE_COLOURS, STAGE_COLOURS } from './drawMap';

const MAPS = [...PLAYABLE_MAPS, ...UPCOMING_MAPS];
const SIDE_NAMES = ['east', 'south', 'west', 'north'];
const MOST_SEARCHED = 2000;
const SETBACKS: readonly SimEvent['type'][] = ['stun', 'reel', 'shove', 'caught', 'bite'];

function find<Kind extends HTMLElement>(id: string): Kind {
  return document.getElementById(id) as Kind;
}

const canvas = find<HTMLCanvasElement>('map');
const difficultyField = find<HTMLSelectElement>('difficulty');
const mapField = find<HTMLSelectElement>('place');
const roundField = find<HTMLInputElement>('round');
const seedField = find<HTMLInputElement>('seed');
const timeField = find<HTMLInputElement>('time');
const speedField = find<HTMLSelectElement>('speed');
const playButton = find<HTMLButtonElement>('play');

let level: Level;
let state: MatchState;
let skills: Difficulty[];
let seats: BotMind[];
let setbacks: number[];
let isPlaying = false;
let lastFrame = 0;
let owedTicks = 0;

function row(cells: readonly string[], colour?: string): HTMLTableRowElement {
  const line = document.createElement('tr');
  cells.forEach((text, index) => {
    const cell = line.insertCell();
    if (index === 0 && colour) cell.append(swatch(colour));
    cell.append(text);
  });
  return line;
}

function swatch(colour: string): HTMLSpanElement {
  const mark = document.createElement('span');
  mark.className = 'swatch';
  mark.style.background = colour;
  return mark;
}

function seconds(ticks: number): string {
  return (ticks / TICK_RATE).toFixed(1);
}

function restartRace(): void {
  state = createMatch(level, { players: skills.length });
  skipOverview(state);
  seats = skills.map((skill, seat) => createBot(level, skill, seat));
  setbacks = skills.map(() => 0);
}

function isSetback(event: SimEvent): event is Extract<SimEvent, { player: number }> {
  return SETBACKS.includes(event.type);
}

function advance(): void {
  stepMatch(level, state, seatInputs(level, state, seats, IDLE_INPUT));
  for (const event of state.events) if (isSetback(event)) setbacks[event.player] += 1;
}

function goTo(tick: number): void {
  if (tick < state.tick) restartRace();
  while (state.tick < tick && !state.over) advance();
  show();
}

function hazardCounts(hazards: readonly number[]): string {
  const counts = new Map<string, number>();
  for (const index of hazards) {
    const { kind } = level.hazards[index];
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  return Array.from(counts, ([kind, count]) => `${count} ${kind}`).join(', ');
}

function showLevel(): void {
  const problems = problemsOf(level);
  find('problems').textContent = problems.length > 0 ? problems.join('; ') : 'Meets every rule';
  find('cast').textContent = level.cast.join(', ');
  find('levelHash').textContent = fingerprint(level);
  find('routes').replaceChildren(
    ...level.exits.map(({ kind, side, path, hazards, costs }, index) =>
      row(
        [
          `${kind}, ${SIDE_NAMES[side]}`,
          String(path.length - 1),
          hazardCounts(hazards),
          ...DIFFICULTIES.map((skill) => seconds(costs[skill])),
        ],
        ROUTE_COLOURS[index],
      ),
    ),
  );
}

function show(): void {
  drawMap(canvas, level, state);
  timeField.value = String(state.tick);
  find('tick').textContent = `${state.tick} (${phaseOf(state)})`;
  find('raceHash').textContent = fingerprint(state);
  playButton.textContent = isPlaying ? 'Pause' : 'Play';
  find('rivals').replaceChildren(
    ...state.players.map(({ mode, finishedAt, exit, armed }, index) =>
      row(
        [
          skills[index],
          armed ? `${mode}, armed` : mode,
          finishedAt === null ? '' : seconds(finishedAt),
          exit === null ? '' : level.exits[exit].kind,
          String(setbacks[index]),
        ],
        RIVAL_COLOURS[index],
      ),
    ),
  );
}

function open(difficulty: Difficulty, seed: number, round: number, map: MapId): void {
  level = generateLevel(difficulty, seed, round, map);
  skills = [...DIFFICULTIES, difficulty];
  isPlaying = false;
  difficultyField.value = difficulty;
  mapField.value = map;
  seedField.value = String(seed);
  roundField.value = String(round);
  history.replaceState(null, '', `?difficulty=${difficulty}&seed=${seed}&round=${round}&map=${map}`);
  restartRace();
  timeField.min = String(state.tick);
  timeField.max = String(MATCH.limitTicks);
  showLevel();
  show();
}

function askedRound(): number {
  return Math.max(0, Math.floor(Number(roundField.value)));
}

function openFromFields(change = 0): void {
  open(difficultyField.value as Difficulty, Math.max(1, Math.floor(Number(seedField.value)) + change), askedRound(), mapField.value as MapId);
}

function searchBroken(): void {
  const difficulty = difficultyField.value as Difficulty;
  const map = mapField.value as MapId;
  const first = Number(seedField.value) + 1;
  for (let seed = first; seed < first + MOST_SEARCHED; seed++) {
    if (problemsOf(generateLevel(difficulty, seed, askedRound(), map)).length === 0) continue;
    open(difficulty, seed, askedRound(), map);
    return;
  }
  find('problems').textContent = `No broken maze between ${first} and ${first + MOST_SEARCHED - 1}`;
}

function frame(now: number): void {
  if (isPlaying) {
    owedTicks += (Math.min(now - lastFrame, 100) / 1000) * TICK_RATE * Number(speedField.value);
    const whole = Math.floor(owedTicks);
    owedTicks -= whole;
    goTo(state.tick + whole);
    if (state.over) {
      isPlaying = false;
      show();
    }
  }
  lastFrame = now;
  requestAnimationFrame(frame);
}

find('legend').replaceChildren(
  ...Object.entries({ ...STAGE_COLOURS, ...MARKS }).map(([name, colour]) => {
    const item = document.createElement('li');
    item.append(swatch(colour), name);
    return item;
  }),
);
mapField.replaceChildren(...MAPS.map((id) => new Option(id)));
find('controls').addEventListener('submit', (event) => event.preventDefault());
difficultyField.addEventListener('change', () => openFromFields());
seedField.addEventListener('change', () => openFromFields());
roundField.addEventListener('change', () => openFromFields());
mapField.addEventListener('change', () => openFromFields());
find('previous').addEventListener('click', () => openFromFields(-1));
find('next').addEventListener('click', () => openFromFields(1));
find('broken').addEventListener('click', searchBroken);
find('finish').addEventListener('click', () => goTo(MATCH.limitTicks));
timeField.addEventListener('input', () => goTo(Number(timeField.value)));
playButton.addEventListener('click', () => {
  isPlaying = !isPlaying;
  show();
});
addEventListener('resize', show);

const asked = new URLSearchParams(location.search);
const askedDifficulty = DIFFICULTIES.find((difficulty) => difficulty === asked.get('difficulty')) ?? 'normal';
const askedMap = MAPS.find((id) => id === asked.get('map')) ?? MAPS[0];
open(askedDifficulty, Number(asked.get('seed')) || 1, Number(asked.get('round')) || 0, askedMap);
requestAnimationFrame(frame);
