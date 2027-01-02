import { hasSameButtons, isSameInput } from '../net/inputs';
import type { OnlineRoom } from '../net/OnlineRoom';
import { CHECK_EVERY, isSameResult, resultOf, takeResult } from '../net/reports';
import type { Timeline } from '../net/Timeline';
import { type GroundAt, groundOf } from '../render/maze/ground';
import type { Snapshot } from '../render/WorldView';
import { fingerprint } from '../sim/fingerprint';
import { clamp } from '../sim/math';
import { IDLE_INPUT } from '../sim/match';
import { TICK_RATE } from '../sim/tuning';
import type { Level, MatchState, PlayerInput, SimEvent } from '../sim/types';
import { Course, stateFor } from './Course';
import type { MatchSetup } from './contract';
import { Easing } from './Easing';
import { Forecast, type SentInput } from './Forecast';
import { Heard, isForetold } from './Heard';
import { momentOf, snapshotBetween } from './moments';

const MOST_CONFIRMED = 90;
const OLD_NEWS = TICK_RATE;
const LEAN_EVERY = 3;
const REPEAT_EVERY = 30;
const LONGEST_GAP = 12;
const SMALLEST_GAP = 1;
const HURRY = 0.05;
const MOST_HURRY = 0.15;
const WAITS_FOR_RESULT = 5;

export class OnlineRun {
  readonly isShowcase = false;
  readonly isOnline = true;
  input: PlayerInput = IDLE_INPUT;
  private readonly own: number;
  private readonly groundAt: GroundAt;
  private readonly initial: MatchState;
  private readonly heard = new Heard();
  private readonly easing = new Easing();
  private readonly hashes = new Map<number, string>();
  private course: Course | null = null;
  private forecast: Forecast | null = null;
  private head = 0;
  private told = 0;
  private sent: SentInput[] = [];
  private lastSent: SentInput | null = null;
  private asked = 0;
  private returns = 0;
  private hasReplayed = false;
  private waited = 0;
  private isOver = false;

  constructor(
    readonly level: Level,
    private readonly setup: MatchSetup,
    private readonly link: OnlineRoom,
  ) {
    this.own = setup.own ?? 0;
    this.groundAt = groundOf(level);
    this.initial = stateFor(level, setup);
    this.returns = link.returns;
  }

  get state(): MatchState {
    if (this.isOver && this.course) return this.course.state;
    return this.forecast?.state ?? this.initial;
  }

  skipOverview(): void {}

  rest(): void {
    this.input = IDLE_INPUT;
    if (this.forecast && !this.isOver && this.link.room.racing && !this.link.isQuiet) this.ask(this.asked);
  }

  advance(seconds: number): SimEvent[] {
    const events: SimEvent[] = [];
    const timeline = this.link.timelineOf(this.setup.seed);
    this.easing.fade(seconds);
    if (this.isOver) return this.amendResult(events);
    if (!timeline) return events;
    const course = (this.course ??= new Course(this.level, this.setup, timeline));
    const hasNews = this.confirm(course, timeline, events);
    if (this.settle(course, timeline, events, seconds)) return events;
    if (course.state.over) return events;
    if (course.count < timeline.length) {
      this.link.noteStatus('catchingUp');
      return events;
    }
    if (hasNews || !this.forecast) this.correct(() => this.rewind(course, events));
    if (!this.link.room.racing) {
      this.link.noteStatus('stopped');
      return events;
    }
    if (this.link.isQuiet) {
      this.link.noteStatus('reconnecting');
      return events;
    }
    this.link.noteStatus('racing');
    this.moveHead(seconds, events);
    return events;
  }

  snapshot(): Snapshot {
    return this.easing.ease(this.plainSnapshot());
  }

  private plainSnapshot(): Snapshot {
    if (this.forecast && !this.isOver) return this.forecast.snapshot(this.head - Math.floor(this.head));
    const moment = momentOf(this.level, this.state, this.groundAt);
    return snapshotBetween(moment, moment, 1, this.state, this.groundAt);
  }

  private confirm(course: Course, timeline: Timeline, events: SimEvent[]): boolean {
    const until = Math.min(timeline.length, course.count + MOST_CONFIRMED);
    const hasNews = until > course.count;
    while (course.count < until && !course.state.over) {
      const tick = course.count;
      course.step();
      this.acknowledge(timeline, tick);
      if (course.count > this.told) this.tellConfirmed(course, timeline, events);
      if (course.count % CHECK_EVERY === 0) this.check(course);
    }
    if (hasNews) {
      this.heard.forget(course.count);
      this.link.noteDrivers(course.drivers);
    }
    return hasNews;
  }

  private acknowledge(timeline: Timeline, tick: number): void {
    for (const change of timeline.at(tick)) {
      if (change.seat !== this.own) continue;
      if ('input' in change) {
        const found = this.sent.findIndex((sent) => sent.tick <= tick && isSameInput(sent.input, change.input));
        this.sent.splice(0, found + 1);
      } else if ('isOnline' in change && change.isOnline) {
        this.sent = [];
        this.lastSent = null;
      }
    }
  }

  private tellConfirmed(course: Course, timeline: Timeline, events: SimEvent[]): void {
    const tick = course.count - 1;
    const isOld = timeline.length - tick > OLD_NEWS;
    for (const event of course.state.events) {
      if (event.type === 'over') continue;
      if (isForetold(event, this.own) && !this.heard.isNewlyConfirmed(event, tick)) continue;
      if (!isOld || event.type === 'finish') events.push(event);
    }
    this.told = course.count;
  }

  private check(course: Course): void {
    const hash = fingerprint(course.state);
    this.hashes.set(course.count, hash);
    if (this.link.isHost && !this.hasReplayed) this.link.sendCheck({ seed: this.setup.seed, tick: course.count, hash });
  }

  private settle(course: Course, timeline: Timeline, events: SimEvent[], seconds: number): boolean {
    if (!this.link.hasDiverged && this.hasDifferentHash()) {
      if (this.hasReplayed) this.link.noteDiverged();
      else {
        this.hasReplayed = true;
        this.hashes.clear();
        this.course = new Course(this.level, this.setup, timeline);
        return true;
      }
    }
    const { result } = this.link;
    if (this.link.hasDiverged && !this.link.isHost) {
      if (result) takeResult(this.level, course.state, result);
      else if (course.state.over) {
        this.waited += seconds;
        if (this.waited < WAITS_FOR_RESULT) return true;
      }
    }
    if (!course.state.over) return false;
    this.correct(() => {
      this.isOver = true;
    });
    if (this.link.isHost) this.link.sendResult(resultOf(this.setup.seed, course.state));
    this.link.noteStatus('over');
    events.push({ type: 'over' });
    return true;
  }

  private amendResult(events: SimEvent[]): SimEvent[] {
    const { result, isHost, hasDiverged } = this.link;
    const { course } = this;
    if (!result || !course || isHost || hasDiverged || isSameResult(result, resultOf(result.seed, course.state))) return events;
    takeResult(this.level, course.state, result);
    this.link.noteDiverged();
    events.push({ type: 'over' });
    return events;
  }

  private hasDifferentHash(): boolean {
    if (this.link.isHost) return false;
    for (const [tick, hash] of this.link.checks) {
      const own = this.hashes.get(tick);
      if (own === undefined) continue;
      this.link.checks.delete(tick);
      if (own !== hash) {
        this.link.checks.set(tick, hash);
        return true;
      }
    }
    return false;
  }

  private correct(change: () => void): void {
    const shown = this.snapshot();
    change();
    this.easing.note(shown, this.plainSnapshot());
  }

  private rewind(course: Course, events: SimEvent[]): void {
    this.forecast = new Forecast(this.level, this.groundAt, this.own, course);
    this.heard.rewind();
    this.head = Math.max(this.head, course.count + 1);
    this.foretell(this.forecast, events);
  }

  private moveHead(seconds: number, events: SimEvent[]): void {
    const { forecast } = this;
    if (!forecast) return;
    const gap = this.link.tickToPlay() - this.head;
    if (gap > LONGEST_GAP) {
      this.correct(() => {
        this.head += gap;
        this.foretell(forecast, events);
      });
      return;
    }
    const hurry = Math.abs(gap) < SMALLEST_GAP ? 0 : clamp(gap * HURRY, -MOST_HURRY, MOST_HURRY);
    this.head += seconds * TICK_RATE * (1 + hurry);
    this.foretell(forecast, events);
  }

  private foretell(forecast: Forecast, events: SimEvent[]): void {
    const until = Math.floor(this.head);
    while (forecast.count < until) {
      const tick = forecast.count;
      if (tick >= this.asked) this.ask(tick);
      for (const event of forecast.step(this.sent, tick >= until - 2)) {
        if (isForetold(event, this.own) && this.heard.isNewlyForetold(event, tick)) events.push(event);
      }
    }
  }

  private ask(tick: number): void {
    this.asked = tick + 1;
    if (this.link.returns !== this.returns) {
      this.returns = this.link.returns;
      this.lastSent = null;
    }
    const { input, lastSent } = this;
    const waited = lastSent ? tick - lastSent.tick : Infinity;
    const isDue = lastSent === null || !hasSameButtons(input, lastSent.input) || (waited >= LEAN_EVERY && !isSameInput(input, lastSent.input));
    if (!isDue && waited < REPEAT_EVERY) return;
    this.lastSent = { tick, input };
    this.sent.push(this.lastSent);
    this.link.sendInput(tick, input);
  }
}
