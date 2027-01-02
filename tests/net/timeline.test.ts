import { describe, expect, it } from 'vitest';
import { Course } from '../../src/game/Course';
import { Hands, MACHINE_AFTER, STILL_AFTER } from '../../src/net/Hands';
import { QUIT, writeInput } from '../../src/net/inputs';
import { RaceClock } from '../../src/net/RaceClock';
import type { TicksNotice } from '../../src/net/room';
import { Timeline } from '../../src/net/Timeline';
import { IDLE_INPUT } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import type { PlayerInput } from '../../src/sim/types';
import { raceOf } from '../support/fakeRoom';

const east: PlayerInput = { ...IDLE_INPUT, x: 127 };
const jump: PlayerInput = { ...IDLE_INPUT, jump: true };
const race = raceOf({ map: 'porto', difficulty: 'easy', seed: 1 }, 2, 1);
const ticks = (from: number, count: number, rest: Partial<TicksNotice> = {}): TicksNotice => ({ from, count, in: [], net: [], slack: null, ...rest });
const newTimeline = (seats = [0, 1]): Timeline => new Timeline(race, { setup: race, tickMs: 1000 / 60, seats });

describe('the record of a race', () => {
  it('grows in order and takes each step once, although some come twice', () => {
    const timeline = newTimeline();
    expect(timeline.add(ticks(0, 3, { in: [[1, 2, writeInput(east)]] }))).toBe(true);
    expect(timeline.add(ticks(0, 5, { in: [[1, 2, writeInput(east)], [0, 4, writeInput(jump)]] }))).toBe(true);
    expect(timeline.add(ticks(1, 2))).toBe(false);
    expect(timeline.length).toBe(5);
    expect([timeline.at(2), timeline.at(3), timeline.at(4)]).toEqual([[{ seat: 1, input: east }], [], [{ seat: 0, input: jump }]]);
  });

  it('does not jump over steps that have not arrived', () => {
    const timeline = newTimeline();
    expect(timeline.add(ticks(3, 3))).toBe(false);
    expect(timeline.length).toBe(0);
  });

  it('leaves out what it cannot read and whoever does not race', () => {
    const timeline = newTimeline();
    timeline.add(ticks(0, 3, { in: [[0, 1, 'nonsense'], [7, 1, writeInput(east)], [0, 9, writeInput(east)]], net: [[9, 1, 'off']] }));
    expect([timeline.at(1), timeline.at(9), timeline.malformed]).toEqual([[], [], 1]);
  });

  it('leaves to the machine from the start whoever had already left', () => {
    expect(newTimeline([0]).at(0)).toEqual([{ seat: 1, hasQuit: true }]);
  });

  it('notes on its step who quits, and who had given up before the start', () => {
    const timeline = new Timeline(race, { setup: race, tickMs: 1000 / 60, seats: [0, 1] }, [0]);
    timeline.add(ticks(0, 5, { in: [[1, 3, QUIT]] }));
    expect([timeline.at(0), timeline.at(3), timeline.malformed]).toEqual([[{ seat: 0, hasQuit: true }], [{ seat: 1, hasQuit: true }], 0]);
    expect([0, 1, 2].map((seat) => timeline.hasQuit(seat))).toEqual([true, true, false]);
  });
});

describe('the hands of each seat', () => {
  it('keep what was last pressed', () => {
    const hands = Hands.of(2);
    expect(hands.step(0, [{ seat: 1, input: east }])).toEqual([IDLE_INPUT, east]);
    expect(hands.step(1, [])).toEqual([IDLE_INPUT, east]);
  });

  it('go still half a second after a cut, pass to the machine at eight seconds and come back', () => {
    const hands = Hands.of(1);
    hands.step(0, [{ seat: 0, input: east }]);
    const given = [hands.step(10, [{ seat: 0, isOnline: false }])];
    for (let tick = 11; tick <= 10 + MACHINE_AFTER; tick++) given.push(hands.step(tick, []));
    expect(given.findIndex(([input]) => input.x === 0)).toBe(STILL_AFTER);
    expect([9, 10 + STILL_AFTER, 9 + MACHINE_AFTER, 10 + MACHINE_AFTER].map((tick) => hands.driverOf(0, tick))).toEqual(['person', 'nobody', 'nobody', 'machine']);
    expect(hands.step(600, [{ seat: 0, isOnline: true }, { seat: 0, input: jump }])).toEqual([jump]);
    expect(hands.driverOf(0, 600)).toBe('person');
  });

  it('pass to the machine on the very step of quitting, and for good', () => {
    const hands = Hands.of(1);
    hands.step(0, [{ seat: 0, input: east }]);
    expect(hands.step(1, [{ seat: 0, input: east }, { seat: 0, hasQuit: true }])).toEqual([IDLE_INPUT]);
    hands.step(2, [{ seat: 0, isOnline: false }]);
    expect(hands.step(3, [{ seat: 0, isOnline: true }, { seat: 0, input: jump }])).toEqual([IDLE_INPUT]);
    expect([0, 1, 3].map((tick) => hands.copy().driverOf(0, tick))).toEqual(['machine', 'machine', 'machine']);
  });

  it('copies do not touch the original', () => {
    const hands = Hands.of(1);
    hands.copy().step(0, [{ seat: 0, input: east }]);
    expect(hands.step(0, [])).toEqual([IDLE_INPUT]);
  });
});

describe('the clock of a race', () => {
  it('goes further ahead when inputs arrive late, and slowly comes back', () => {
    let now = 0;
    const clock = new RaceClock(10, () => now);
    clock.hear(0, null);
    const first = clock.leadMs;
    clock.hear(0, -50);
    const raised = clock.leadMs;
    expect(raised).toBe(first + 80);
    clock.hear(0, -50);
    expect(clock.leadMs).toBe(raised);
    now = 1000;
    clock.hear(100, 200);
    expect(clock.leadMs).toBeLessThan(raised);
    expect(clock.tickToPlay()).toBeCloseTo(100 + clock.leadMs / 10);
  });

  it('notices a silence of more than 600 ms', () => {
    let now = 0;
    const clock = new RaceClock(10, () => now);
    now = 600;
    expect(clock.isQuiet).toBe(false);
    now = 601;
    expect(clock.isQuiet).toBe(true);
  });
});

describe('a record that comes cut in different pieces', () => {
  const inputs: TicksNotice['in'] = [[0, 30, writeInput(east)], [1, 45, writeInput({ ...IDLE_INPUT, z: 127 })], [0, 90, writeInput({ ...IDLE_INPUT, z: -127 })], [1, 90, writeInput(east)], [1, 620, writeInput(east)], [0, 700, writeInput(jump)], [1, 710, QUIT]];
  const net: TicksNotice['net'] = [[1, 90, 'off'], [1, 620, 'on'], [0, 640, 'off'], [0, 640, 'on']];
  const LONG = 800;
  const level = generateLevel(race.difficulty, race.seed, race.round, race.map);

  function playedIn(pieces: readonly number[]): { changes: unknown[]; state: unknown } {
    const timeline = newTimeline();
    const course = new Course(level, race, timeline);
    for (let from = 0, turn = 0; from < LONG; turn++) {
      const count = Math.min(pieces[turn % pieces.length], LONG - from);
      const isHere = ([, tick]: readonly [number, number, string]): boolean => tick >= from && tick < from + count;
      timeline.add(ticks(from, count, { in: inputs.filter(isHere), net: net.filter(isHere) }));
      from += count;
      while (course.count < timeline.length) course.step();
    }
    return { changes: Array.from({ length: LONG }, (_, tick) => timeline.at(tick)), state: structuredClone(course.state) };
  }

  it.each([[[1]], [[3]], [[7, 1, 50]], [[91]], [[90, 531]]])('ends the same with pieces of %j steps as all at once', (pieces) => {
    expect(playedIn(pieces)).toEqual(playedIn([LONG]));
  });

  it('hears first what was pressed and then who has left, in each step', () => {
    const timeline = newTimeline();
    timeline.add(ticks(0, 100, { net: [[1, 90, 'off']], in: [[1, 90, writeInput(east)]] }));
    expect(timeline.at(90)).toEqual([{ seat: 1, input: east }, { seat: 1, isOnline: false }]);
  });
});
