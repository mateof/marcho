import { type Binding, type Bindings, HAT_REST_BEYOND, PAD_ACTIONS, type PadAction } from './bindings';
import type { GamepadSnapshot } from './controls';

interface AxisWatch {
  rest: number;
  known: boolean;
  guessed: boolean;
  spent: boolean;
  graded: boolean;
  settled: boolean;
  noise: number;
  first: number | null;
  likelyRest: number;
  low: number;
  high: number;
  last: number;
  stillAt: number;
  stillFor: number;
}

const LISTEN_SECONDS = 0.4;
const LONGEST_WAIT_FOR_CALM = 2;
const RESTLESS = 0.5;
const STILL_SECONDS = 0.15;
const BACK_AT_ZERO_SECONDS = 0.3;
const DOUBTFUL_STILL_SECONDS = 1.5;
const STILL = 0.04;
const MOVED = 0.6;
const HAT_MOVED = 0.2;
const NEAR_ZERO = 0.1;
const NEAR_REST = 0.25;
const MENU_ONLY: readonly PadAction[] = ['accept', 'back'];

function sameControl(first: Binding, second: Binding): boolean {
  if (first.kind !== second.kind || first.index !== second.index) return false;
  if (first.kind === 'axis' && second.kind === 'axis') {
    return Math.sign(first.far - first.rest) === Math.sign(second.far - second.rest);
  }
  if (first.kind === 'hat' && second.kind === 'hat') return Math.abs(first.at - second.at) < 0.1;
  return true;
}

export class GamepadSetup {
  readonly bindings: Bindings = {};
  strength = 0;
  conflict: PadAction | null = null;
  private step = 0;
  private listening = LISTEN_SECONDS;
  private waited = 0;
  private axes: AxisWatch[] = [];
  private stuck = new Set<number>();
  private button: number | null = null;

  get action(): PadAction | null {
    return PAD_ACTIONS[this.step] ?? null;
  }

  get progress(): number {
    return this.step;
  }

  get ready(): boolean {
    return this.listening <= 0;
  }

  get holding(): boolean {
    return this.button !== null || this.moved().length > 0;
  }

  skip(): void {
    if (this.action) delete this.bindings[this.action];
    this.go(this.step + 1);
  }

  repeat(): void {
    this.go(Math.max(0, this.step - 1));
    if (this.action) delete this.bindings[this.action];
    this.axes = [];
    this.stuck = new Set();
    this.listening = LISTEN_SECONDS;
    this.waited = 0;
  }

  private go(step: number): void {
    this.step = step;
    this.conflict = null;
    this.forgetPress();
  }

  private forgetPress(): void {
    this.button = null;
    this.strength = 0;
    for (const axis of this.axes) {
      axis.settled ||= Math.abs(axis.last - axis.rest) < NEAR_REST && axis.high - axis.low > 1 + NEAR_REST;
      axis.low = axis.last;
      axis.high = axis.last;
      axis.first = null;
      axis.likelyRest = 0;
      axis.spent = true;
    }
  }

  update(pad: GamepadSnapshot, dt: number): void {
    if (!this.action) return;
    this.watchAxes(pad, dt);
    this.mendRests();
    if (this.listening > 0) {
      this.listen(pad, dt);
      return;
    }
    const wasHolding = this.holding;
    this.watchButtons(pad);
    if (!wasHolding && this.holding) this.conflict = null;
    this.strength = this.strongest(pad);
    if (!this.holding) return;
    if (this.button !== null && pad.buttons[this.button]?.pressed) return;
    this.wakeAxes();
    if (!this.holding) return;
    if (!this.moved().every((index) => this.released(this.axes[index]))) return;
    this.take(this.chosen());
  }

  private listen(pad: GamepadSnapshot, dt: number): void {
    this.listening -= dt;
    this.waited += dt;
    if (this.listening > 0) return;
    const restless = this.axes.some((axis) => axis.high - axis.low > RESTLESS) || pad.buttons.some(({ pressed }) => pressed);
    if (restless && this.waited < LONGEST_WAIT_FOR_CALM) {
      this.listening = LISTEN_SECONDS;
      this.forgetPress();
    } else this.learnRest(pad);
  }

  private wakeAxes(): void {
    for (const axis of this.axes) {
      const { last, high, low, likelyRest, stillFor } = axis;
      const mayRestHere = !axis.known && Math.abs(last) > 1 - NEAR_REST && Math.sign(last) === likelyRest;
      if (!mayRestHere || high - low > 1 + STILL) continue;
      if (stillFor < (this.button === null ? DOUBTFUL_STILL_SECONDS : STILL_SECONDS)) continue;
      Object.assign(axis, { rest: likelyRest, known: true, guessed: true, spent: false, first: null, low: last, high: last });
    }
  }

  private mendRests(): void {
    this.axes.forEach((axis, index) => {
      if (!axis.guessed || (axis.settled && axis.graded) || Math.abs(axis.last) > NEAR_ZERO) return;
      const crossed = this.travel(axis) > 1 + MOVED;
      if (axis.stillFor < (crossed ? DOUBTFUL_STILL_SECONDS : BACK_AT_ZERO_SECONDS)) return;
      const far = axis.rest > 0 ? 1 : -1;
      for (const action of PAD_ACTIONS) {
        const binding = this.bindings[action];
        if (binding?.kind === 'axis' && binding.index === index) this.bindings[action] = { ...binding, rest: 0, far };
      }
      const start = axis.spent ? axis.last : far;
      Object.assign(axis, { rest: 0, guessed: false, low: Math.min(axis.last, start), high: Math.max(axis.last, start) });
    });
  }

  private learnRest(pad: GamepadSnapshot): void {
    pad.buttons.forEach((button, index) => {
      if (button.pressed) this.stuck.add(index);
    });
    for (const axis of this.axes) {
      axis.noise = Math.max(axis.noise, (axis.high - axis.low) / 2);
      axis.rest = (axis.high + axis.low) / 2;
      axis.known = axis.low !== 0 || axis.high !== 0;
    }
    this.forgetPress();
  }

  private watchAxes(pad: GamepadSnapshot, dt: number): void {
    pad.axes.forEach((value, index) => {
      const axis = (this.axes[index] ??= {
        rest: value,
        known: value !== 0,
        guessed: false,
        spent: true,
        graded: false,
        settled: false,
        noise: 0,
        first: null,
        likelyRest: 0,
        low: value,
        high: value,
        last: value,
        stillAt: value,
        stillFor: 0,
      });
      if (Math.abs(value - axis.stillAt) < STILL + axis.noise * 2) axis.stillFor += dt;
      else Object.assign(axis, { stillAt: value, stillFor: 0 });
      axis.last = value;
      axis.graded ||= Math.abs(value) > NEAR_ZERO && Math.abs(value) < 1 - NEAR_REST;
      axis.low = Math.min(axis.low, value);
      axis.high = Math.max(axis.high, value);
      if (axis.known) return;
      if (axis.likelyRest === 0 && Math.abs(value) > 1 - NEAR_REST) {
        axis.likelyRest = axis.first === null ? Math.sign(value) : -Math.sign(value);
      }
      if (axis.first === null && value !== 0) axis.first = value;
    });
  }

  private watchButtons(pad: GamepadSnapshot): void {
    pad.buttons.forEach((button, index) => {
      if (!button.pressed) this.stuck.delete(index);
      else if (this.button === null && !this.stuck.has(index)) this.button = index;
    });
  }

  private threshold(axis: AxisWatch): number {
    return Math.max(Math.abs(axis.rest) > HAT_REST_BEYOND ? HAT_MOVED : MOVED, axis.noise * 4);
  }

  private moved(): number[] {
    return this.axes.flatMap((axis, index) => (this.travel(axis) >= this.threshold(axis) ? [index] : []));
  }

  private travel(axis: AxisWatch): number {
    return Math.max(axis.high - axis.rest, axis.rest - axis.low);
  }

  private released(axis: AxisWatch): boolean {
    const { last, rest, likelyRest, stillFor } = axis;
    if (Math.abs(last) > HAT_REST_BEYOND) return true;
    if (axis.known) return Math.abs(last - rest) < NEAR_REST + axis.noise;
    if (Math.abs(last) < NEAR_REST) return stillFor >= STILL_SECONDS;
    if (Math.abs(last) < 1 - NEAR_REST || axis.high - axis.low < 1 + MOVED) return false;
    return Math.sign(last) === likelyRest && stillFor >= STILL_SECONDS;
  }

  private strongest(pad: GamepadSnapshot): number {
    const buttons = pad.buttons.map((button, index) =>
      this.stuck.has(index) ? 0 : Math.max(button.value, button.pressed ? 1 : 0),
    );
    const axes = this.axes.map((axis) => {
      const rest = !axis.known && axis.high - axis.low > 1 + STILL ? axis.likelyRest : axis.rest;
      const span = Math.abs(rest) > HAT_REST_BEYOND ? HAT_MOVED : 1 + Math.min(1, Math.abs(rest));
      const level = Math.abs(axis.last - rest) / span;
      return level > 0.12 + axis.noise * 2 ? level : 0;
    });
    return Math.min(1, Math.max(0, ...buttons, ...axes));
  }

  private chosen(): Binding | null {
    const moved = this.moved().sort((a, b) => this.travel(this.axes[b]) - this.travel(this.axes[a]));
    const axis = moved.length > 0 ? this.axisBinding(moved[0]) : null;
    const button: Binding | null = this.button === null ? null : { kind: 'button', index: this.button };
    return button ?? axis;
  }

  private axisBinding(index: number): Binding | null {
    const axis = this.axes[index];
    if (Math.abs(axis.last) > HAT_REST_BEYOND) {
      axis.rest = axis.last;
      axis.known = true;
      const at = axis.first ?? (axis.high <= 1 + STILL ? axis.high : axis.low);
      return Math.abs(at) > HAT_REST_BEYOND ? null : { kind: 'hat', index, at: Math.max(-1, Math.min(1, at)) };
    }
    const settled = axis.known ? axis.rest : axis.last;
    const nearEnd = Math.abs(settled) > 1 - NEAR_REST;
    const rest = nearEnd ? Math.sign(settled) : axis.known ? settled : 0;
    const far = Math.abs(axis.high - rest) > Math.abs(axis.low - rest) ? axis.high : axis.low;
    axis.guessed ||= !axis.known && nearEnd;
    axis.rest = rest;
    axis.known = true;
    return { kind: 'axis', index, rest: Math.max(-1, Math.min(1, rest)), far: far > rest ? 1 : -1 };
  }

  private take(binding: Binding | null): void {
    const { action } = this;
    this.forgetPress();
    if (!binding || !action) return;
    this.conflict = this.rivalOf(action, binding);
    if (this.conflict) return;
    this.bindings[action] = binding;
    this.go(this.step + 1);
  }

  private rivalOf(action: PadAction, binding: Binding): PadAction | null {
    const menuOnly = MENU_ONLY.includes(action);
    const rivals = PAD_ACTIONS.slice(0, this.step).filter((other) =>
      menuOnly ? MENU_ONLY.includes(other) || other === 'pause' : !MENU_ONLY.includes(other),
    );
    return rivals.find((other) => {
      const taken = this.bindings[other];
      return taken !== undefined && sameControl(taken, binding);
    }) ?? null;
  }
}
