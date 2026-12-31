import type { Outfit } from '../../src/characters/wardrobe/pieces';
import type { GameView, MatchSetup } from '../../src/game/contract';
import { createBot, seatInputs, type Seat } from '../../src/sim/ai/bots';
import { hazardPose, type HazardStage } from '../../src/sim/hazards';
import { createMatch, IDLE_INPUT, phaseOf, skipOverview, stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { heightOf } from '../../src/sim/player';
import { centreX, centreZ } from '../../src/sim/space';
import { MATCH, MAZE, RULES, TICK_RATE } from '../../src/sim/tuning';
import type { Level, MatchState, PlayerInput } from '../../src/sim/types';
import { drawMazeMap } from '../../src/ui/MazeMap';
import { PortraitStudio } from '../../src/ui/Portraits';
import { seatStyle } from '../../src/ui/seats';

type Listener = (state: MatchState, level: Level) => void;
type EventListener = Parameters<GameView['onEvents']>[0];

const levelOf: (difficulty: MatchSetup['difficulty'], seed: number, round: number) => Level = generateLevel;
const MAP_PIXELS = 1600;
const LONGEST_FRAME = 0.1;
const STAGE_COLOURS: Record<HazardStage, string> = { idle: '#6d5f94', warning: '#ffd34d', active: '#ff3b5c' };

interface Running {
  setup: MatchSetup;
  level: Level;
  state: MatchState;
  seats: Seat[];
}

class FlatView implements GameView {
  private readonly pen: CanvasRenderingContext2D;
  private readonly map = document.createElement('canvas');
  private readonly eventListeners = new Set<EventListener>();
  private readonly frameListeners = new Set<Listener>();
  private studio: PortraitStudio | null = null;
  private portrait: { picture: HTMLCanvasElement; area: DOMRect } | null = null;
  private running: Running | null = null;
  private input: PlayerInput = IDLE_INPUT;
  private isMoving = false;
  private isPaused = false;
  private scene: 'backdrop' | 'character' | 'match' = 'backdrop';
  private before = 0;
  private owed = 0;
  private frame = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('This browser cannot draw the test view');
    this.pen = pen;
    this.resize();
    this.frame = requestAnimationFrame((now) => this.run(now));
  }

  async prepare(setup: MatchSetup, onProgress: (share: number) => void): Promise<void> {
    onProgress(0.2);
    const level = levelOf(setup.difficulty, setup.seed, setup.round);
    const state = createMatch(level, { players: setup.seats.length, round: setup.round });
    const seats = setup.seats.map(({ skill }, seat) => (skill ? createBot(level, skill, seat) : null));
    onProgress(0.7);
    drawMazeMap(this.map, level, MAP_PIXELS);
    await new Promise((resolve) => setTimeout(resolve, 200));
    onProgress(1);
    this.running = { setup, level, state, seats };
    this.isMoving = false;
    this.scene = 'match';
  }

  start(): void {
    this.isMoving = true;
    this.isPaused = false;
    this.owed = 0;
  }

  setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  skipOverview(): void {
    if (this.running) skipOverview(this.running.state);
  }

  setInput(input: PlayerInput): void {
    this.input = input;
  }

  onEvents(listener: EventListener): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  onFrame(listener: Listener): () => void {
    this.frameListeners.add(listener);
    return () => this.frameListeners.delete(listener);
  }

  showBackdrop(): void {
    this.scene = 'backdrop';
    this.isMoving = false;
    if (!this.running) drawMazeMap(this.map, generateLevel('normal', 7), MAP_PIXELS);
  }

  setFreeArea(): void {}

  setCovered(): void {}

  showCharacter(character: string, outfit: Outfit | undefined, area: DOMRect): void {
    this.scene = 'character';
    this.studio ??= new PortraitStudio();
    const width = Math.max(1, Math.round(area.width * devicePixelRatio));
    const height = Math.max(1, Math.round(area.height * devicePixelRatio));
    const drawn = this.studio.draw({ id: character, outfit, framing: 'whole' }, width, height);
    if (!drawn) return;
    const picture = document.createElement('canvas');
    picture.width = width;
    picture.height = height;
    picture.getContext('2d')?.drawImage(drawn, 0, 0);
    this.portrait = { picture, area };
  }

  resize(): void {
    this.canvas.width = Math.round(this.canvas.clientWidth * devicePixelRatio);
    this.canvas.height = Math.round(this.canvas.clientHeight * devicePixelRatio);
  }

  setReducedMotion(): void {}

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.studio?.dispose();
    this.eventListeners.clear();
    this.frameListeners.clear();
  }

  private run(now: number): void {
    this.frame = requestAnimationFrame((next) => this.run(next));
    const elapsed = Math.min(LONGEST_FRAME, (now - this.before) / 1000);
    this.before = now;
    if (this.running && this.isMoving && !this.isPaused) this.advance(this.running, elapsed);
    this.draw(now / 1000);
  }

  private advance({ level, state, seats }: Running, elapsed: number): void {
    this.owed += elapsed * TICK_RATE;
    for (; this.owed >= 1; this.owed--) {
      stepMatch(level, state, seatInputs(level, state, seats, this.input));
      if (state.events.length === 0) continue;
      for (const listener of this.eventListeners) listener(state.events, state, level);
    }
    for (const listener of this.frameListeners) listener(state, level);
  }

  private draw(seconds: number): void {
    const { pen, canvas } = this;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.fillStyle = this.scene === 'match' ? '#1b1230' : '#3a2866';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    if (this.scene === 'match' && this.running) this.drawMatch(this.running);
    else if (this.scene === 'backdrop') this.drawBackdrop(seconds);
    else if (this.portrait) {
      const { picture, area } = this.portrait;
      const box = canvas.getBoundingClientRect();
      pen.drawImage(picture, (area.left - box.left) * devicePixelRatio, (area.top - box.top) * devicePixelRatio);
    }
  }

  private drawBackdrop(seconds: number): void {
    const { pen, canvas, map } = this;
    const size = Math.max(canvas.width, canvas.height) * 1.5;
    pen.translate(canvas.width / 2, canvas.height / 2);
    pen.rotate(0.12);
    pen.globalAlpha = 0.6;
    pen.drawImage(map, -size / 2 + Math.sin(seconds / 9) * 40, -size / 2 + Math.cos(seconds / 9) * 40, size, size);
    pen.globalAlpha = 1;
  }

  private drawMatch({ level, state }: Running): void {
    const { pen, canvas } = this;
    const [player] = state.players;
    const whole = level.size * MAZE.cell + 6.8;
    const phase = phaseOf(state);
    const shortest = Math.min(canvas.width, canvas.height);
    const far = shortest / whole;
    const near = shortest / (RULES[level.difficulty].visionRadius * 2);
    const dropped = phase === 'overview' ? 0 : phase === 'descent' ? 1 + (state.tick + MATCH.countdownTicks) / MATCH.descentTicks : 1;
    const scale = far + (near - far) * dropped;
    pen.setTransform(scale, 0, 0, scale, canvas.width / 2 - player.x * scale * dropped, canvas.height / 2 - player.z * scale * dropped);
    pen.drawImage(this.map, -whole / 2, -whole / 2, whole, whole);
    level.hazards.forEach((hazard) => {
      const x = centreX(level.size, hazard.cell);
      const z = centreZ(level.size, hazard.cell);
      const isAcross = hazard.axis === 'x';
      pen.fillStyle = STAGE_COLOURS[hazardPose(hazard, state.tick).stage];
      pen.fillRect(x - (isAcross ? 0.5 : 1.3), z - (isAcross ? 1.3 : 0.5), isAcross ? 1 : 2.6, isAcross ? 2.6 : 1);
    });
    level.weapons.forEach((cell, index) => {
      if (state.weapons[index].readyAt <= state.tick) this.dot(centreX(level.size, cell), centreZ(level.size, cell), 0.35, '#b5793c');
    });
    if (state.chaser.mode !== 'defeated') this.dot(state.chaser.x, state.chaser.z, 0.7, '#7a5a48');
    state.players.forEach(({ thread, x, z, airTicks }, seat) => {
      const { color } = seatStyle(seat);
      for (const cell of thread) this.dot(centreX(level.size, cell), centreZ(level.size, cell), 0.12, color);
      this.dot(x, z - heightOf(airTicks), 0.45, color);
    });
  }

  private dot(x: number, z: number, radius: number, colour: string): void {
    this.pen.beginPath();
    this.pen.arc(x, z, radius, 0, Math.PI * 2);
    this.pen.fillStyle = colour;
    this.pen.fill();
    this.pen.strokeStyle = '#1b1230';
    this.pen.lineWidth = 0.1;
    this.pen.stroke();
  }
}

export function createFlatView(canvas: HTMLCanvasElement): GameView {
  return new FlatView(canvas);
}
