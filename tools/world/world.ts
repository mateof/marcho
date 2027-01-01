import type { MatchSetup } from '../../src/game/contract';
import { createMeasuredGameView, type MeasuredGameView } from '../../src/game/createGameView';
import { zoneAt } from '../../src/render/maze/zones';
import type { QualityLevel } from '../../src/render/quality';
import { HAZARD_VARIANTS } from '../../src/sim/hazards';
import { INPUT_RANGE } from '../../src/sim/tuning';
import type { Difficulty, MapId, SimEvent } from '../../src/sim/types';
import { showStill } from './still';

const CAST = ['suso', 'dorinda', 'anxo', 'carmina'];
const element = <Kind extends HTMLElement>(id: string): Kind => document.querySelector<Kind>(`#${id}`)!;
const canvas = element<HTMLCanvasElement>('game');
const params = new URLSearchParams(location.search);
const difficulty = element<HTMLSelectElement>('difficulty');
const seed = element<HTMLInputElement>('seed');
const auto = element<HTMLInputElement>('auto');
const facts = element<HTMLOutputElement>('facts');
difficulty.value = params.get('difficulty') ?? 'easy';
seed.value = params.get('seed') ?? '7';
auto.checked = params.has('auto');
document.body.classList.toggle('bare', params.has('bare'));

const setupFor = (): MatchSetup => ({
  map: (params.get('map') as MapId | null) ?? 'porto',
  difficulty: difficulty.value as Difficulty,
  seed: Number(seed.value),
  round: Number(params.get('round') ?? 0),
  rules: { slaps: params.has('slaps'), items: params.has('items') },
  seats: CAST.map((character, seat) => ({ character, skill: seat === 0 && !auto.checked ? null : (difficulty.value as Difficulty) })),
});

const tally = { frames: 0, seconds: 0, slowest: 0, calls: 0, triangles: 0, tick: 0, over: false, events: {} as Record<string, number>, errors: [] as string[], me: { x: 0, z: 0 }, mode: '', zone: -1 };
let view: MeasuredGameView | null = null;

function openView(): MeasuredGameView {
  const quality = (params.get('quality') as QualityLevel | null) ?? undefined;
  const opened = createMeasuredGameView(canvas, { quality, speech: (id) => id });
  opened.onEvents((events: readonly SimEvent[]) => {
    for (const { type } of events) tally.events[type] = (tally.events[type] ?? 0) + 1;
  });
  let before = performance.now();
  opened.onFrame((state) => {
    const now = performance.now();
    const spent = (now - before) / 1000;
    before = now;
    const { calls, triangles } = opened.report();
    tally.frames += 1;
    tally.seconds += spent;
    tally.slowest = Math.max(tally.slowest, spent);
    tally.calls = Math.max(tally.calls, calls);
    tally.triangles = Math.max(tally.triangles, triangles);
    tally.tick = state.tick;
    tally.over = state.over;
    const { x, z, mode } = state.players[0];
    tally.me = { x, z };
    tally.mode = mode;
    tally.zone = zoneAt(Number(seed.value), x, z);
  });
  return opened;
}

const activeView = (): MeasuredGameView => (view ??= openView());

async function begin(): Promise<void> {
  await activeView().prepare(setupFor(), (share) => (facts.value = `${Math.round(share * 100)} %`));
  activeView().start();
}

element<HTMLFormElement>('panel').addEventListener('submit', (event) => {
  event.preventDefault();
  void begin();
});
element('skip').addEventListener('click', () => activeView().skipOverview());
let isPaused = false;
element('pause').addEventListener('click', () => activeView().setPaused((isPaused = !isPaused)));
element('backdrop').addEventListener('click', () => activeView().showBackdrop());
const dress = (): void => activeView().showCharacter(CAST[0], undefined, new DOMRect(innerWidth * 0.1, innerHeight * 0.08, innerWidth * 0.8, innerHeight * 0.5));
element('dress').addEventListener('click', dress);
addEventListener('resize', () => view?.resize());

const held = new Set<string>();
const steer = (): void => {
  const axis = (more: string, less: string): number => (Number(held.has(more)) - Number(held.has(less))) * INPUT_RANGE;
  view?.setInput({ x: axis('ArrowRight', 'ArrowLeft'), z: axis('ArrowDown', 'ArrowUp'), jump: held.has(' '), act: held.has('e'), item: held.has('q') });
};
addEventListener('keydown', ({ key }) => {
  held.add(key);
  steer();
});
addEventListener('keyup', ({ key }) => {
  held.delete(key);
  steer();
});
addEventListener('error', ({ message }) => tally.errors.push(message));
addEventListener('unhandledrejection', ({ reason }) => tally.errors.push(String(reason)));
setInterval(() => {
  if (!view || tally.frames === 0) return;
  const { calls, triangles, quality } = view.report();
  facts.value = `${calls} chamadas, ${triangles} triángulos, ${quality}`;
}, 500);

Object.assign(window, { lab: { tally, begin, dress, activeView, setupFor, variants: Object.keys(HAZARD_VARIANTS), showStill: (options: Parameters<typeof showStill>[1]) => showStill(canvas, options) } });
if (params.has('play')) void begin();
