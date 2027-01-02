import { PEOPLE, PERSON_IDS } from '../../src/characters/people';
import type { MessageNotice, Person, Room, RoomInput, RoomNet, RoomNotices, StartNotice, TicksNotice } from '../../src/net/room';
import type { OnlineRace } from '../../src/net/shared';
import { nextRandom } from '../../src/sim/random';

const STEP_MS = 50;
const SILENT_MS = 2000;
const PING_MS = 500;
const RELAY_MS = 10_000;
const AHEAD_MS = 5000;
const CHUNK_TICKS = 2000;

export interface Weather {
  roundTrip: number;
  jitter: number;
  stallEvery?: number;
  stallLasts?: number;
}

export const CALM: Weather = { roundTrip: 50, jitter: 0 };

export function raceOf(level: Pick<OnlineRace, 'map' | 'difficulty' | 'seed'>, people: number, machines = 0): OnlineRace {
  const seats = Array.from({ length: people + machines }, (_, seat) => {
    const character = PERSON_IDS[seat];
    const isPerson = seat < people;
    return { character, outfit: PEOPLE[character].outfit, skill: isPerson ? null : level.difficulty, room: isPerson ? seat : null, person: isPerson ? `p${seat + 1}` : null, ...(isPerson ? { name: `P${seat}` } : {}) };
  });
  return { ...level, round: 0, courtesyTicks: 1800, rules: { slaps: true, items: true }, seats };
}

interface Race extends StartNotice {
  startedAt: number;
  closed: number;
  waiting: RoomInput[];
  inputs: RoomInput[];
  nets: RoomNet[];
  last: Map<number, number>;
}

type Listeners = { [Event in keyof RoomNotices]?: Set<(notice: RoomNotices[Event]) => void> };

export class FakeClock {
  now = 0;
  private readonly tasks: { at: number; order: number; run: () => void }[] = [];
  private order = 0;

  at(time: number, run: () => void): void {
    this.tasks.push({ at: Math.max(time, this.now), order: this.order++, run });
  }

  pass(ms: number): void {
    const until = this.now + ms;
    for (;;) {
      let next = -1;
      this.tasks.forEach((task, index) => {
        if (task.at > until) return;
        const best = this.tasks[next];
        if (!best || task.at < best.at || (task.at === best.at && task.order < best.order)) next = index;
      });
      if (next < 0) break;
      const [task] = this.tasks.splice(next, 1);
      this.now = task.at;
      task.run();
    }
    this.now = until;
  }
}

export class FakeRoom implements Room {
  host: string;
  readonly seats = 4;
  racing = false;
  people: readonly Person[] = [];
  shared: unknown = null;
  isConnected = true;
  isOnline = true;
  hasEntered = false;
  isGone = false;
  lostAt = 0;
  heardAt = 0;
  next = 0;
  received = 0;
  slack: number | null = null;
  mine: unknown = null;
  sentMessages = 0;
  private upUntil = 0;
  private downUntil = 0;
  private line = 0;
  private readonly listeners: Listeners = {};

  constructor(
    private readonly server: FakeServer,
    readonly me: string,
    readonly seat: number,
    private readonly weather: Weather,
    private readonly chance: { seed: number },
  ) {
    this.host = server.host;
  }

  invite(): Promise<{ url: string; qr: string }> {
    return Promise.resolve({ url: 'https://trebello.example.com/j#token', qr: '' });
  }

  kick(id: string): void {
    this.up(() => this.server.kick(this, id));
  }

  close(): void {
    this.up(() => this.server.close());
  }

  setMine(data: unknown): void {
    this.up(() => {
      this.mine = structuredClone(data);
      this.server.tell();
    });
  }

  setShared(data: unknown): void {
    this.up(() => this.server.share(this, structuredClone(data)));
  }

  start({ tickMs, setup }: { tickMs: number; setup: unknown }): void {
    this.up(() => this.server.start(this, tickMs, structuredClone(setup)));
  }

  input(tick: number, data: string): void {
    this.up(() => this.server.input(this, tick, data));
  }

  send(data: unknown, to?: string): void {
    this.up(() => this.server.pass(this, structuredClone(data), to));
  }

  end(): void {
    this.up(() => this.server.end(this));
  }

  leave(): void {
    this.up(() => this.server.leave(this, 'left'));
  }

  on<Event extends keyof RoomNotices>(event: Event, listener: (notice: RoomNotices[Event]) => void): () => void {
    const listeners = (this.listeners[event] ??= new Set() as never) as Set<typeof listener>;
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  emit<Event extends keyof RoomNotices>(event: Event, notice: RoomNotices[Event]): void {
    for (const listener of (this.listeners[event] as Set<(notice: RoomNotices[Event]) => void> | undefined) ?? []) listener(notice);
  }

  cut(isNoticed = true): void {
    this.isConnected = false;
    this.hasEntered = false;
    this.line += 1;
    if (isNoticed) this.server.drop(this);
    this.server.clock.at(this.server.clock.now + SILENT_MS, () => {
      if (!this.isConnected) this.emit('link', { state: 'lost', rtt: null });
    });
  }

  reconnect(): void {
    this.isConnected = true;
    this.line += 1;
    this.upUntil = this.downUntil = this.server.clock.now;
    this.up(() => this.server.enter(this));
  }

  ping(): void {
    this.up(() => {});
  }

  down(run: () => void): void {
    if (!this.isConnected) return;
    const { line } = this;
    this.downUntil = this.arrivalAfter(this.downUntil);
    this.server.clock.at(this.downUntil, () => {
      if (line === this.line) run();
    });
  }

  private up(run: () => void): void {
    if (!this.isConnected || this.isGone) return;
    this.sentMessages += 1;
    const { line } = this;
    this.upUntil = this.arrivalAfter(this.upUntil);
    this.server.clock.at(this.upUntil, () => {
      if (line !== this.line || this.isGone) return;
      this.server.hear(this);
      run();
    });
  }

  private arrivalAfter(previous: number): number {
    const { roundTrip, jitter, stallEvery = 0, stallLasts = 0 } = this.weather;
    const { now } = this.server.clock;
    const arrival = now + roundTrip / 2 + nextRandom(this.chance) * jitter;
    const phase = stallEvery > 0 ? (arrival + this.seat * 1700) % stallEvery : Infinity;
    return Math.max(previous, phase < stallLasts ? arrival + stallLasts - phase : arrival);
  }
}

export class FakeServer {
  host = 'p1';
  shared: unknown = null;
  race: Race | null = null;
  readonly rooms: FakeRoom[] = [];
  private isClosed = false;

  constructor(
    readonly clock: FakeClock,
    private readonly seed: number,
  ) {
    const step = (): void => {
      if (this.isClosed) return;
      this.step();
      clock.at(clock.now + STEP_MS, step);
    };
    clock.at(STEP_MS, step);
  }

  join(weather: Weather): FakeRoom {
    const held = this.rooms.filter(({ isGone }) => this.race !== null || !isGone).map(({ seat }) => seat);
    const seat = [0, 1, 2, 3].find((free) => !held.includes(free)) ?? held.length;
    const room = new FakeRoom(this, `p${this.rooms.length + 1}`, seat, weather, { seed: this.seed * 101 + seat });
    this.rooms.push(room);
    const ping = (): void => {
      room.ping();
      this.clock.at(this.clock.now + PING_MS, ping);
    };
    this.clock.at(this.clock.now + PING_MS, ping);
    this.enter(room);
    return room;
  }

  comeBack(room: FakeRoom): boolean {
    if (!this.race?.seats.includes(room.seat)) return false;
    room.isGone = false;
    this.enter(room);
    return true;
  }

  enter(room: FakeRoom): void {
    room.hasEntered = true;
    this.closeTicks();
    this.hear(room);
    room.down(() => room.emit('link', { state: 'open', rtt: null }));
    this.tell();
    room.next = room.received;
    if (this.race) this.deliver(room, this.race);
  }

  drop(room: FakeRoom): void {
    this.closeTicks();
    this.setOnline(room, false);
  }

  hear(room: FakeRoom): void {
    this.closeTicks();
    room.heardAt = this.clock.now;
    this.setOnline(room, true);
  }

  share(room: FakeRoom, data: unknown): void {
    if (room.me !== this.host) return;
    this.shared = data;
    this.tell();
  }

  start(room: FakeRoom, tickMs: number, setup: unknown): void {
    if (room.me !== this.host) return;
    const { now } = this.clock;
    const present = this.rooms.filter(({ isGone }) => !isGone);
    this.race = { setup, tickMs, seats: present.map(({ seat }) => seat), startedAt: now, closed: 0, waiting: [], inputs: [], nets: present.filter(({ isOnline }) => !isOnline).map(({ seat }) => [seat, 0, 'off'] as const), last: new Map() };
    this.tell();
    for (const each of present) {
      each.next = each.received = 0;
      each.heardAt = now;
      this.sendStart(each, this.race);
    }
  }

  reload(room: FakeRoom): void {
    if (!this.race) return;
    room.next = room.received = 0;
    this.sendStart(room, this.race);
    this.deliver(room, this.race);
  }

  end(room: FakeRoom): void {
    if (room.me !== this.host) return;
    for (const each of this.rooms) if (this.race) this.deliver(each, this.race);
    this.race = null;
    this.tell();
  }

  pass(room: FakeRoom, d: unknown, to?: string): void {
    const notice: MessageNotice = { from: room.me, d };
    for (const other of this.rooms) if (other !== room && (to === undefined || to === other.me)) other.down(() => other.emit('message', notice));
  }

  kick(room: FakeRoom, id: string): void {
    const other = this.rooms.find(({ me }) => me === id);
    if (room.seat === 0 && other) this.leave(other, 'kicked');
  }

  leave(room: FakeRoom, reason: string): void {
    this.setOnline(room, false);
    room.down(() => room.emit('closed', { reason }));
    room.isGone = true;
    this.relay();
    this.tell();
  }

  close(): void {
    this.isClosed = true;
    for (const room of this.rooms) room.down(() => room.emit('closed', { reason: 'closed' }));
  }

  input(room: FakeRoom, wanted: number, data: string): void {
    const { race } = this;
    if (!race || !race.seats.includes(room.seat)) return;
    const slack = Math.round(race.startedAt + (wanted + 1) * race.tickMs - this.clock.now);
    room.slack = room.slack === null ? slack : Math.min(room.slack, slack);
    const ahead = race.closed + Math.ceil(AHEAD_MS / race.tickMs);
    const tick = Math.max(Math.min(wanted, ahead), race.closed, race.last.get(room.seat) ?? 0);
    race.last.set(room.seat, tick);
    race.waiting.push([room.seat, tick, data]);
  }

  tell(): void {
    const people = this.rooms.filter(({ isGone }) => !isGone).map(({ me, seat, isOnline, mine }): Person => ({ id: me, seat, role: seat === 0 ? 'owner' : 'guest', online: isOnline, mine }));
    const { host, shared } = this;
    const racing = this.race !== null;
    for (const room of this.rooms) {
      room.down(() => {
        Object.assign(room, { host, people, shared, racing });
        room.emit('room', undefined);
      });
    }
  }

  private step(): void {
    this.closeTicks();
    for (const room of this.rooms) if (this.race && room.isOnline && this.clock.now - room.heardAt > SILENT_MS) this.setOnline(room, false);
    this.relay();
    for (const room of this.rooms) if (this.race) this.deliver(room, this.race);
  }

  private closeTicks(): void {
    const { race } = this;
    if (!race) return;
    const until = Math.floor((this.clock.now - race.startedAt) / race.tickMs);
    if (until <= race.closed) return;
    const due = race.waiting.filter(([, tick]) => tick < until).sort((one, other) => one[1] - other[1]);
    race.waiting = race.waiting.filter(([, tick]) => tick >= until);
    race.inputs.push(...due);
    race.closed = until;
  }

  private deliver(room: FakeRoom, race: Race): void {
    if (!room.hasEntered || room.isGone) return;
    while (room.next < race.closed) {
      const from = room.next;
      const until = Math.min(race.closed, from + CHUNK_TICKS);
      const isDue = ([, tick]: RoomInput | RoomNet): boolean => tick >= from && tick < until;
      const notice: TicksNotice = { from, count: until - from, in: race.inputs.filter(isDue), net: race.nets.filter(isDue), slack: room.slack };
      room.slack = null;
      room.next = until;
      room.down(() => {
        room.received = until;
        room.emit('ticks', notice);
      });
    }
  }

  private sendStart(room: FakeRoom, { setup, tickMs, seats }: Race): void {
    room.down(() => room.emit('start', { setup, tickMs, seats }));
  }

  private setOnline(room: FakeRoom, online: boolean): void {
    if (room.isOnline === online) return;
    room.isOnline = online;
    if (!online) room.lostAt = this.clock.now;
    if (this.race?.seats.includes(room.seat)) this.race.nets.push([room.seat, this.race.closed, online ? 'on' : 'off']);
    this.tell();
  }

  private relay(): void {
    const host = this.rooms.find(({ me }) => me === this.host);
    if (host && !host.isGone && (host.isOnline || this.clock.now - host.lostAt < RELAY_MS)) return;
    const next = this.rooms.find(({ isGone, isOnline }) => !isGone && isOnline);
    if (!next || next === host) return;
    this.host = next.me;
    this.tell();
  }
}
