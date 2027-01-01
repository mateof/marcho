import { describe, expect, it } from 'vitest';
import { Hands, MACHINE_AFTER, STILL_AFTER } from '../../src/net/Hands';
import { writeInput } from '../../src/net/inputs';
import { RaceClock } from '../../src/net/RaceClock';
import type { TicksNotice } from '../../src/net/room';
import { Timeline } from '../../src/net/Timeline';
import { IDLE_INPUT } from '../../src/sim/match';
import type { PlayerInput } from '../../src/sim/types';
import { raceOf } from '../support/fakeRoom';

const east: PlayerInput = { ...IDLE_INPUT, x: 127 };
const jump: PlayerInput = { ...IDLE_INPUT, jump: true };
const race = raceOf({ map: 'porto', difficulty: 'easy', seed: 1 }, 2, 1);
const ticks = (from: number, count: number, rest: Partial<TicksNotice> = {}): TicksNotice => ({ from, count, in: [], net: [], slack: null, ...rest });
const newTimeline = (seats = [0, 1]): Timeline => new Timeline(race, { race: 1, setup: race, tickMs: 1000 / 60, seats });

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

  it('counts as away from the start whoever had already left', () => {
    expect(newTimeline([0]).at(0)).toEqual([{ seat: 1, isOnline: false }]);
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
