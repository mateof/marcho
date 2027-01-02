import { type Camera, NeutralToneMapping, PCFShadowMap, type Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import { paintAtlas } from '../characters/atlas';
import { isPlayer, ROLE_IDS, type RoleId } from '../characters/cast';
import type { Entrant } from '../render/actors/Players';
import type { Speech } from '../render/effects/Bubbles';
import { firstGuess, QUALITY_PRESETS, QualityGovernor, type QualityLevel } from '../render/quality';
import { Showroom } from '../render/Showroom';
import { WorldView } from '../render/WorldView';
import { levelSteps } from '../sim/maze/generate';
import { NO_TRICKS } from '../sim/tricks';
import { MATCH, TICK_RATE } from '../sim/tuning';
import type { Level, MatchState } from '../sim/types';
import type { FreeScene, GameView, MatchSetup } from './contract';
import { MatchRun } from './MatchRun';
import { OnlineRun } from './OnlineRun';

const SLICE_MS = 10;
const LONGEST_FRAME = 0.1;
const SHOWCASE_RADIUS = 12;
const SHOWCASE_LASTS = 60 * TICK_RATE;
const LEAD_IN_SECONDS = (MATCH.descentTicks + MATCH.countdownTicks) / TICK_RATE;

export interface GameViewOptions {
  speech?: Speech;
  quality?: QualityLevel;
  onQuality?: (level: QualityLevel) => void;
}

export interface FrameReport {
  calls: number;
  triangles: number;
  quality: QualityLevel;
  geometries: number;
  textures: number;
}

export interface MeasuredGameView extends GameView {
  report(): FrameReport;
}

interface Playing {
  world: WorldView;
  run: MatchRun | OnlineRun;
}

type Mode = 'nothing' | 'match' | 'backdrop' | 'character';
type EventListener = Parameters<GameView['onEvents']>[0];
type FrameListener = (state: MatchState, level: Level) => void;

const nextFrame = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function entrantOf({ character, outfit }: { character: string; outfit?: Entrant['outfit'] }): Entrant {
  const role = ROLE_IDS.find((id): id is RoleId => id === character);
  if (!role || !isPlayer(role)) throw new Error(`There is no playable character called ${character}`);
  return { role, outfit };
}

export function createMeasuredGameView(canvas: HTMLCanvasElement, options: GameViewOptions = {}): MeasuredGameView {
  const renderer = new WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const atlas = paintAtlas();
  const governor = new QualityGovernor(options.quality ?? firstGuess(matchMedia('(pointer: coarse)').matches, navigator.hardwareConcurrency));
  const eventListeners = new Set<EventListener>();
  const frameListeners = new Set<FrameListener>();
  let mode: Mode = 'nothing';
  let playing: Playing | null = null;
  let showroom: Showroom | null = null;
  let area: DOMRect | null = null;
  const freeAreas: Partial<Record<FreeScene, DOMRect>> = {};
  let covered: readonly DOMRect[] = [];
  let isRunning = false;
  let isPaused = false;
  let isReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let isDisposed = false;
  let turn = 0;
  let loadingTurn: number | null = null;
  let isStillDrawn = false;
  let request = 0;
  let before: number | null = null;
  let lastReport: FrameReport | null = null;

  const applyQuality = (): void => {
    isStillDrawn = false;
    const { pixelRatio, shadowSize, effects } = QUALITY_PRESETS[governor.level];
    renderer.setPixelRatio(Math.min(devicePixelRatio, pixelRatio));
    playing?.world.setShadows(shadowSize);
    playing?.world.setEffects(isReduced ? effects / 2 : effects);
  };

  const applyMotion = (): void => {
    if (playing) playing.world.isReduced = isReduced;
    if (showroom) showroom.isReduced = isReduced;
    applyQuality();
  };

  const fit = (): void => {
    isStillDrawn = false;
    const { clientWidth, clientHeight } = canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setSize(clientWidth, clientHeight, false);
    playing?.world.rig.resize(clientWidth, clientHeight);
    if (playing) playing.world.rig.freeArea = freeAreas[playing.run.isShowcase ? 'backdrop' : 'overview'] ?? null;
    playing?.world.leaveFree(freeAreas.race ?? null, covered);
    if (showroom && area) showroom.frame(area, canvas.getBoundingClientRect());
  };

  const clearPlaying = (): void => {
    playing?.world.dispose();
    playing = null;
    renderer.renderLists.dispose();
  };

  const render = (scene: Scene, camera: Camera): void => {
    renderer.render(scene, camera);
    const { render: drawn, memory } = renderer.info;
    lastReport = { calls: drawn.calls, triangles: drawn.triangles, quality: governor.level, geometries: memory.geometries, textures: memory.textures };
  };

  const assemble = async (setup: MatchSetup, showcaseRadius: number | undefined, onProgress: (share: number) => void): Promise<Playing> => {
    const mine = ++turn;
    loadingTurn = mine;
    isStillDrawn = false;
    if (mode === 'match') isRunning = false;
    const checkTurn = (): void => {
      if (mine !== turn || isDisposed) throw new DOMException('Another scene took its place', 'AbortError');
    };
    const inSlices = async <Step, Result>(steps: Generator<Step, Result>, onSlice: (step: Step) => void): Promise<Result> => {
      let since = performance.now();
      let step = steps.next();
      while (!step.done) {
        if (performance.now() - since > SLICE_MS) {
          onSlice(step.value);
          await nextFrame();
          if (mine !== turn || isDisposed) steps.return(undefined as never);
          checkTurn();
          since = performance.now();
        }
        step = steps.next();
      }
      return step.value;
    };
    onProgress(0);
    await nextFrame();
    checkTurn();
    const entrants = setup.seats.map(entrantOf);
    const level = await inSlices(levelSteps(setup.difficulty, setup.seed, setup.round, setup.map), () => {});
    const world = await inSlices(WorldView.assemble({ level, entrants, atlas, speech: options.speech ?? null, showcaseRadius, own: setup.own, names: setup.link && setup.seats.map(({ name }) => name ?? null) }), onProgress);
    try {
      await nextFrame();
      checkTurn();
      const { clientWidth, clientHeight } = canvas;
      world.rig.resize(Math.max(1, clientWidth), Math.max(1, clientHeight));
      world.isReduced = isReduced;
      world.setShadows(QUALITY_PRESETS[governor.level].shadowSize);
      const run = setup.link ? new OnlineRun(level, setup, setup.link) : new MatchRun(level, setup);
      world.update(run.snapshot(), 0);
      await renderer.compileAsync(world.scene, world.rig.camera);
      checkTurn();
      onProgress(1);
      return { world, run };
    } catch (error) {
      world.dispose();
      throw error;
    }
  };

  const present = (next: Playing, nextMode: Mode): void => {
    clearPlaying();
    playing = next;
    mode = nextMode;
    loadingTurn = null;
    isRunning = nextMode === 'backdrop';
    isPaused = false;
    before = null;
    fit();
    applyMotion();
  };

  const buildBackdrop = async (): Promise<void> => {
    const seats = (['maruxa', 'suso', 'pura', 'anxo'] as const).map((character) => ({ character, skill: 'normal' as const }));
    const seed = Math.floor(Math.random() * 2 ** 31);
    const next = await assemble({ map: 'porto', difficulty: 'easy', seed, round: 0, rules: NO_TRICKS, seats }, SHOWCASE_RADIUS, () => {});
    next.run.skipOverview();
    for (let ticks = 0; ticks < LEAD_IN_SECONDS * TICK_RATE; ticks++) next.run.advance(1 / TICK_RATE);
    present(next, 'backdrop');
  };

  const showBackdrop = (): void => {
    buildBackdrop().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      throw error;
    });
  };

  const drawPlaying = ({ world, run }: Playing, delta: number): void => {
    const isMoving = isRunning && (!isPaused || run.isOnline);
    if (loadingTurn === turn && !isMoving && isStillDrawn) return;
    isStillDrawn = true;
    const events = isMoving ? run.advance(delta) : [];
    for (const event of events) world.react(event);
    world.update(run.snapshot(), isMoving ? delta : 0);
    render(world.scene, world.rig.camera);
    if (mode !== 'match' || !isMoving) return;
    if (events.length > 0) for (const listener of eventListeners) listener(events, run.state, run.level);
    for (const listener of frameListeners) listener(run.state, run.level);
  };

  const frame = (now: number): void => {
    request = requestAnimationFrame(frame);
    const elapsed = before === null ? 0 : (now - before) / 1000;
    before = now;
    const delta = Math.min(elapsed, LONGEST_FRAME);
    if (mode === 'character' && showroom) {
      showroom.update(delta);
      render(showroom.scene, showroom.camera);
    } else if (playing && (mode === 'match' || mode === 'backdrop')) {
      drawPlaying(playing, delta);
      if (isRunning && !isPaused && elapsed > 0 && options.quality === undefined && governor.observe(elapsed)) {
        applyQuality();
        fit();
        options.onQuality?.(governor.level);
      }
      if (mode === 'backdrop' && isRunning && (playing.run.state.over || playing.run.state.tick > SHOWCASE_LASTS)) {
        isRunning = false;
        showBackdrop();
      }
    }
  };

  const onRestored = (): void => {
    applyQuality();
    fit();
  };

  canvas.addEventListener('webglcontextrestored', onRestored);
  applyQuality();
  fit();
  request = requestAnimationFrame(frame);

  return {
    async prepare(setup, onProgress) {
      present(await assemble(setup, undefined, onProgress), 'match');
    },
    start() {
      if (mode !== 'match') throw new Error('Prepare a match before starting it');
      isRunning = true;
      before = null;
    },
    setPaused(paused) {
      isPaused = paused;
      if (playing?.run.isOnline) {
        if (paused) playing.run.rest();
        return;
      }
      before = null;
    },
    skipOverview() {
      if (mode === 'match') playing?.run.skipOverview();
    },
    watch(seat) {
      if (mode === 'match') playing?.world.watch(seat);
    },
    setInput(input) {
      if (playing && mode === 'match') playing.run.input = input;
    },
    onEvents(listener) {
      eventListeners.add(listener);
      return () => eventListeners.delete(listener);
    },
    onFrame(listener) {
      frameListeners.add(listener);
      return () => frameListeners.delete(listener);
    },
    showBackdrop() {
      if (playing?.run.isShowcase && (mode === 'backdrop' || mode === 'character')) {
        turn += 1;
        mode = 'backdrop';
        isRunning = true;
        isPaused = false;
        before = null;
        fit();
        return;
      }
      showBackdrop();
    },
    setFreeArea(scene, free) {
      freeAreas[scene] = free;
      fit();
    },
    setCovered(areas) {
      covered = areas;
      playing?.world.leaveFree(freeAreas.race ?? null, covered);
    },
    showCharacter(character, outfit, place) {
      const entrant = entrantOf({ character, outfit });
      turn += 1;
      if (playing && !playing.run.isShowcase) clearPlaying();
      showroom ??= new Showroom(atlas);
      showroom.isReduced = isReduced;
      showroom.show(entrant);
      area = place;
      mode = 'character';
      fit();
    },
    resize: fit,
    setReducedMotion(reduced) {
      isReduced = reduced;
      applyMotion();
    },
    dispose() {
      isDisposed = true;
      turn += 1;
      cancelAnimationFrame(request);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      eventListeners.clear();
      frameListeners.clear();
      clearPlaying();
      showroom?.dispose();
      showroom = null;
      atlas.dispose();
      renderer.dispose();
      mode = 'nothing';
    },
    report() {
      return lastReport ?? { calls: 0, triangles: 0, quality: governor.level, geometries: 0, textures: 0 };
    },
  };
}

export function createGameView(canvas: HTMLCanvasElement, options: GameViewOptions = {}): GameView {
  return createMeasuredGameView(canvas, options);
}
