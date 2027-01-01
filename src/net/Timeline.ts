import type { PlayerInput } from '../sim/types';
import { QUIT, readInput } from './inputs';
import type { StartNotice, TicksNotice } from './room';
import type { OnlineRace } from './shared';

export type Change = { seat: number; input: PlayerInput } | { seat: number; isOnline: boolean } | { seat: number; hasQuit: true };

const NOTHING: readonly Change[] = [];

export class Timeline {
  length = 0;
  malformed = 0;
  readonly tickMs: number;
  private readonly changes = new Map<number, Change[]>();
  private readonly quitters = new Set<number>();
  private readonly seatOf: ReadonlyMap<number, number>;

  constructor(
    readonly race: OnlineRace,
    { tickMs, seats }: StartNotice,
    gone: readonly number[] = [],
  ) {
    this.tickMs = tickMs;
    this.seatOf = new Map(race.seats.flatMap(({ room }, seat) => (room === null ? [] : [[room, seat] as const])));
    for (const [room, seat] of this.seatOf) if (!seats.includes(room) || gone.includes(seat)) this.noteQuit(0, seat);
  }

  add({ from, count, in: inputs, net }: TicksNotice): boolean {
    const until = from + count;
    if (from > this.length || until <= this.length) return false;
    const isNew = (tick: number): boolean => tick >= this.length && tick < until;
    for (const [room, tick, data] of inputs) {
      const seat = this.seatOf.get(room);
      if (seat === undefined || !isNew(tick)) continue;
      if (data === QUIT) {
        this.noteQuit(tick, seat);
        continue;
      }
      const input = readInput(data);
      if (input) this.note(tick, { seat, input });
      else this.malformed += 1;
    }
    for (const [room, tick, state] of net) {
      const seat = this.seatOf.get(room);
      if (seat !== undefined && isNew(tick)) this.note(tick, { seat, isOnline: state === 'on' });
    }
    this.length = until;
    return true;
  }

  at(tick: number): readonly Change[] {
    return this.changes.get(tick) ?? NOTHING;
  }

  hasQuit(seat: number): boolean {
    return this.quitters.has(seat);
  }

  private noteQuit(tick: number, seat: number): void {
    this.quitters.add(seat);
    this.note(tick, { seat, hasQuit: true });
  }

  private note(tick: number, change: Change): void {
    const noted = this.changes.get(tick);
    if (noted) noted.push(change);
    else this.changes.set(tick, [change]);
  }
}
