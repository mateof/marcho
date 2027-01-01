import type { PlayerInput } from '../sim/types';
import { MATCH, TICK_RATE } from '../sim/tuning';
import { QUIT, writeInput } from './inputs';
import type { Driver } from './Hands';
import { RaceClock } from './RaceClock';
import { type Check, type RaceResult, readCheck, readResult } from './reports';
import type { LinkState, MessageNotice, Person, Room, StartNotice, TicksNotice } from './room';
import { type OnlineRace, readGone, readMine, readRace, readShared, type Mine, type Shared } from './shared';
import { Timeline } from './Timeline';

export type RaceStatus = 'waiting' | 'racing' | 'reconnecting' | 'catchingUp' | 'stopped' | 'over';

export interface Mate extends Omit<Person, 'mine'> {
  isMe: boolean;
  isHost: boolean;
  mine: Mine | null;
}

export interface OnlineEvents {
  room: void;
  start: OnlineRace;
  status: RaceStatus;
  drivers: readonly Driver[];
  diverged: void;
  message: { from: string; data: unknown };
  line: LinkState;
  closed: string;
}

type Listener<Event extends keyof OnlineEvents> = (news: OnlineEvents[Event]) => void;

export class OnlineRoom {
  status: RaceStatus = 'waiting';
  drivers: readonly Driver[] = [];
  line: LinkState = 'open';
  isClosed = false;
  hasDiverged = false;
  returns = 0;
  readonly checks = new Map<number, string>();
  result: RaceResult | null = null;
  private timeline: Timeline | null = null;
  private isUnderWay = false;
  private hasUnreadableRace = false;
  private clock: RaceClock | null = null;
  private readonly listeners = new Map<keyof OnlineEvents, Set<(news: never) => void>>();
  private readonly leaveRoom: (() => void)[];

  constructor(
    readonly room: Room,
    private readonly now: () => number = () => performance.now(),
  ) {
    this.leaveRoom = [
      room.on('room', () => this.noteRoom()),
      room.on('start', (notice) => this.begin(notice)),
      room.on('ticks', (notice) => this.hearTicks(notice)),
      room.on('message', (notice) => this.hearMessage(notice)),
      room.on('link', ({ state }) => this.noteLine(state)),
      room.on('closed', ({ reason }) => this.noteClosed(reason)),
    ];
  }

  get isOnline(): boolean {
    return this.line !== 'lost';
  }

  get race(): OnlineRace | null {
    return this.room.racing && this.isUnderWay ? (this.timeline?.race ?? null) : null;
  }

  get isUnreadable(): boolean {
    return this.room.racing && this.hasUnreadableRace;
  }

  get isOwner(): boolean {
    return this.room.people.some(({ id, role }) => id === this.room.me && role === 'owner');
  }

  get isHost(): boolean {
    return this.room.me === this.room.host;
  }

  get mates(): Mate[] {
    const { me, host, people } = this.room;
    return people.map(({ mine, ...person }) => ({ ...person, isMe: person.id === me, isHost: person.id === host, mine: readMine(mine) }));
  }

  get shared(): Shared | null {
    return readShared(this.room.shared);
  }

  on<Event extends keyof OnlineEvents>(event: Event, listener: Listener<Event>): () => void {
    const listeners = this.listeners.get(event) ?? new Set();
    this.listeners.set(event, listeners.add(listener));
    return () => listeners.delete(listener);
  }

  ownSeatIn({ seats }: OnlineRace): number | null {
    const mine = this.room.people.find(({ id }) => id === this.room.me);
    const seat = mine ? seats.findIndex(({ room, person }) => room === mine.seat && person === mine.id) : -1;
    return seat < 0 ? null : seat;
  }

  matesIn({ seats }: OnlineRace): Mate[] {
    return this.mates.filter(({ id, seat }) => seats.some(({ room, person }) => room === seat && person === id));
  }

  setMine(mine: Mine): void {
    this.room.setMine(mine);
  }

  setShared(shared: Shared): void {
    this.room.setShared(shared);
  }

  startRace(race: OnlineRace): void {
    const staying = this.matesIn(race).filter(({ mine }) => mine?.left !== race.seed);
    const gone = race.seats.flatMap(({ person }, seat) => (person === null || staying.some(({ id }) => id === person) ? [] : [seat]));
    this.room.start({ tickMs: 1000 / TICK_RATE, setup: { ...race, gone } });
  }

  quitRace(): boolean {
    const { race, timeline } = this;
    const seat = race && this.ownSeatIn(race);
    if (seat === null || !timeline || timeline.hasQuit(seat)) return false;
    this.room.input(Math.max(0, Math.floor(this.tickToPlay())), QUIT);
    return true;
  }

  say(data: unknown, to?: string): void {
    this.room.send({ say: data }, to);
  }

  dispose(): void {
    for (const leave of this.leaveRoom) leave();
    this.listeners.clear();
  }

  timelineOf(seed: number): Timeline | null {
    return this.timeline?.race.seed === seed ? this.timeline : null;
  }

  get isQuiet(): boolean {
    return !this.isOnline || this.isClosed || (this.clock?.isQuiet ?? true);
  }

  tickToPlay(): number {
    return this.clock?.tickToPlay() ?? 0;
  }

  sendInput(tick: number, input: PlayerInput): void {
    this.room.input(tick, writeInput(input));
  }

  sendCheck(check: Check): void {
    this.room.send({ check });
  }

  sendResult(result: RaceResult): void {
    this.room.send({ result });
  }

  noteStatus(status: RaceStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.tell('status', status);
  }

  noteDrivers(drivers: readonly Driver[]): void {
    if (drivers.length === this.drivers.length && drivers.every((driver, seat) => driver === this.drivers[seat])) return;
    this.drivers = drivers;
    this.tell('drivers', drivers);
  }

  noteDiverged(): void {
    this.hasDiverged = true;
    this.tell('diverged', undefined);
  }

  private noteRoom(): void {
    if (!this.room.racing) this.isUnderWay = this.hasUnreadableRace = false;
    this.tell('room', undefined);
  }

  private begin(notice: StartNotice): void {
    const race = readRace(notice.setup);
    this.hasUnreadableRace = race === null;
    if (!race) {
      console.error('The race that the room has started cannot be read');
      this.timeline = null;
      this.isUnderWay = false;
      this.tell('room', undefined);
      return;
    }
    this.timeline = new Timeline(race, notice, readGone(notice.setup, race));
    this.isUnderWay = true;
    this.clock = new RaceClock(notice.tickMs, this.now);
    this.checks.clear();
    this.result = null;
    this.hasDiverged = false;
    this.noteStatus('waiting');
    this.tell('start', race);
  }

  private hearTicks(notice: TicksNotice): void {
    if (this.timeline?.add(notice)) this.clock?.hear(this.timeline.length, notice.slack);
  }

  private hearMessage({ from, d }: MessageNotice): void {
    if (typeof d !== 'object' || d === null) return;
    if ('say' in d) this.tell('message', { from, data: d.say });
    if (from !== this.room.host || !this.timeline) return;
    const check = 'check' in d ? readCheck(d.check) : null;
    if (check?.seed === this.timeline.race.seed && check.tick <= MATCH.limitTicks * 2) this.checks.set(check.tick, check.hash);
    const result = 'result' in d ? readResult(d.result, this.timeline.race.seats.length) : null;
    if (result?.seed === this.timeline.race.seed) this.result = result;
  }

  private noteLine(line: LinkState): void {
    if (line === this.line) return;
    if (!this.isOnline) this.returns += 1;
    this.line = line;
    this.tell('line', line);
  }

  private noteClosed(reason: string): void {
    this.isClosed = true;
    this.tell('closed', reason);
  }

  private tell<Event extends keyof OnlineEvents>(event: Event, news: OnlineEvents[Event]): void {
    for (const listener of this.listeners.get(event) ?? []) (listener as Listener<Event>)(news);
  }
}
