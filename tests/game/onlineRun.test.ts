import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Course } from '../../src/game/Course';
import { Forecast } from '../../src/game/Forecast';
import { OnlineRun } from '../../src/game/OnlineRun';
import { MACHINE_AFTER, STILL_AFTER } from '../../src/net/Hands';
import type { OnlineRoom } from '../../src/net/OnlineRoom';
import { fingerprint } from '../../src/sim/fingerprint';
import { IDLE_INPUT } from '../../src/sim/match';
import { nextRandom } from '../../src/sim/random';
import type { PlayerInput } from '../../src/sim/types';
import { CALM, raceOf, type Weather } from '../support/fakeRoom';
import { type Client, OnlineTable } from '../support/onlineRace';

const FAR: Weather = { roundTrip: 200, jitter: 0 };
const east: PlayerInput = { ...IDLE_INPUT, x: 127 };
const race = raceOf({ map: 'porto', difficulty: 'hard', seed: 3 }, 3, 1);

const courseOf = ({ run }: Client): Course => (run as unknown as { course: Course }).course;
const isRacing = (table: OnlineTable): boolean => table.clients.every(({ run }) => run.state.tick > 60);

function allTheSame(table: OnlineTable): void {
  const [first, ...others] = table.endings();
  for (const other of others) expect(other).toEqual(first);
}

describe('a race online', () => {
  let table: OnlineTable;

  beforeEach(() => {
    table = new OnlineTable(race, [FAR, CALM, CALM], 2);
  });

  it('waits at the start until the room begins', () => {
    const { link, run } = table.clients[0];
    expect([link.status, run.state.tick, run.advance(1 / 60)]).toEqual(['waiting', -540, []]);
    table.pass(1);
    expect(link.status).toBe('racing');
    expect(run.state.tick).toBeGreaterThan(-540);
  });

  it('shows and sounds the own jump on the very next frame with 200 ms there and back, and only once', () => {
    const [client] = table.clients;
    client.steer = () => IDLE_INPUT;
    table.passUntil(() => isRacing(table));
    client.events.length = 0;
    client.steer = () => ({ ...IDLE_INPUT, jump: true });
    table.frame();
    expect(client.run.snapshot().places[0].height).toBe(0);
    table.frame();
    table.frame();
    expect(client.run.state.players[0].airTicks).toBeGreaterThan(0);
    expect(client.run.snapshot().places[0].height).toBeGreaterThan(0);
    client.steer = () => IDLE_INPUT;
    table.pass(2);
    const jumps = ({ events }: Client): number => events.filter((event) => event.type === 'jump' && event.player === 0).length;
    expect(table.clients.map(jumps)).toEqual([1, 1, 1]);
  });

  it('foresees the first steps of the machines whatever step the record stops at before the start', () => {
    const [client] = table.clients;
    table.pass(1);
    const timeline = client.link.timelineOf(race.seed)!;
    timeline.add({ from: timeline.length, count: 600, in: [], net: [], slack: null });
    const course = new Course(table.level, client.setup, timeline);
    while (course.state.tick < 0) {
      course.step();
      if (course.state.tick < -40) continue;
      const forecast = new Forecast(table.level, () => 0, 0, course);
      for (let step = 0; step < 45; step++) forecast.step([], false);
      expect(forecast.state.players.every(({ x, z }) => Number.isFinite(x + z))).toBe(true);
    }
  });

  it('never goes back in time and never skips the walk over the maze', () => {
    const ticks: number[] = [];
    const { run } = table.clients[0];
    run.skipOverview();
    for (let frame = 0; frame < 900; frame++) {
      table.frame();
      ticks.push(run.state.tick);
    }
    expect(ticks.every((tick, index) => index === 0 || tick >= ticks[index - 1])).toBe(true);
    expect(ticks[60]).toBeLessThan(-400);
  });

  it('sounds the start, each arrival and the end once for everybody', () => {
    table.finish();
    const finished = table.clients[0].run.state.players.filter(({ finishedAt }) => finishedAt !== null).length;
    for (const { events } of table.clients) {
      const count = (type: string): number => events.filter((event) => event.type === type).length;
      expect([count('go'), count('finish'), count('over')]).toEqual([1, finished, 1]);
      expect(events.at(-1)).toEqual({ type: 'over' });
    }
    allTheSame(table);
  });

  it('gives back the seat after a cut of three seconds', () => {
    table.passUntil(() => isRacing(table));
    const [host, away] = table.clients;
    away.steer = () => east;
    table.pass(0.5);
    away.room.cut();
    table.pass(1);
    expect([away.link.status, host.link.drivers[1]]).toEqual(['reconnecting', 'nobody']);
    const frozen = away.run.state.tick;
    table.pass(2);
    expect(away.run.state.tick).toBe(frozen);
    expect(host.link.drivers[1]).toBe('nobody');
    away.room.reconnect();
    table.pass(1);
    expect([away.link.status, host.link.drivers[1], courseOf(host).inputs[1]]).toEqual(['racing', 'person', east]);
    expect(away.run.state.tick).toBeGreaterThan(frozen + 180);
    table.finish();
    allTheSame(table);
  });

  it('hands the seat to the machine on the same step for everybody in a cut of ten seconds, and back', () => {
    table.passUntil(() => isRacing(table));
    const [host, away, other] = table.clients;
    const turns = new Map<Client, number[]>([[host, []], [away, []], [other, []]]);

    const plain = Course.prototype.step;
    vi.spyOn(Course.prototype, 'step').mockImplementation(function (this: Course) {
      const was = this.drivers[1];
      plain.call(this);
      const client = table.clients.find((each) => courseOf(each) === this);
      if (client && this.drivers[1] !== was) turns.get(client)!.push(this.count);
    });
    away.room.cut();
    table.pass(10);
    expect(host.link.drivers).toEqual(['person', 'machine', 'person', 'machine']);
    away.room.reconnect();
    table.pass(1);
    expect(table.clients.map(({ link }) => link.drivers[1])).toEqual(['person', 'person', 'person']);
    vi.restoreAllMocks();
    const [still, machine, back] = turns.get(host)!;
    expect(machine - still).toBe(MACHINE_AFTER - STILL_AFTER);
    expect(back).toBeGreaterThan(machine);
    expect([turns.get(away), turns.get(other)]).toEqual([turns.get(host), turns.get(host)]);
    table.finish();
    allTheSame(table);
  });

  it('hands the seat of who quits to the machine on the same step for everybody, and for good', () => {
    table.passUntil(() => isRacing(table));
    const quitter = table.clients[1];
    expect(quitter.link.quitRace()).toBe(true);
    table.pass(0.5);
    expect(table.clients.map(({ link }) => link.drivers[1])).toEqual(['machine', 'machine', 'machine']);
    expect(quitter.link.quitRace()).toBe(false);
    quitter.room.cut();
    table.pass(3);
    quitter.room.reconnect();
    table.pass(1);
    expect(table.clients.map(({ link }) => link.drivers[1])).toEqual(['machine', 'machine', 'machine']);
    table.finish();
    allTheSame(table);
    expect(table.clients.map(({ link }) => link.hasDiverged)).toEqual([false, false, false]);
  });

  it('goes on when whoever leads leaves, and somebody else takes over', () => {
    table.passUntil(() => isRacing(table));
    const [host, ...others] = table.clients;
    host.room.leave();
    table.clients.splice(0, 1);
    table.pass(9);
    expect(others.map(({ link }) => [link.isHost, link.drivers[0]])).toEqual([[true, 'machine'], [false, 'machine']]);
    table.finish();
    allTheSame(table);
    expect(others[1].link.hasDiverged).toBe(false);
  });

  it('sends the fingerprint of the race every ten seconds, and everybody else compares it', () => {
    const [host, other] = table.clients;
    const check = vi.spyOn(host.link, 'sendCheck');
    table.pass(25);
    expect(check.mock.calls.map(([{ seed, tick }]) => [seed, tick])).toEqual([[race.seed, 600], [race.seed, 1200]]);
    expect(other.link.checks.size).toBe(0);
  });

  it('tells when the race is stopped before its end', () => {
    table.passUntil(() => isRacing(table));
    table.clients[0].room.end();
    table.pass(1);
    expect(table.clients.map(({ link }) => link.status)).toEqual(['stopped', 'stopped', 'stopped']);
  });

  it('catches up with the record after loading the page again, in silence', () => {
    table.passUntil(() => isRacing(table));
    table.pass(5);
    const back = table.seatClient(table.clients[2].room, 2);
    table.clients[2].link.dispose();
    table.clients[2] = back;
    table.server.reload(back.room);
    const statuses = new Set<string>();
    back.link.on('status', (status) => statuses.add(status));
    table.pass(1.5);
    expect(statuses).toEqual(new Set(['catchingUp', 'racing']));
    expect(Math.abs(back.run.state.tick - table.clients[1].run.state.tick)).toBeLessThan(15);
    expect(back.events.some(({ type }) => type === 'go')).toBe(false);
    table.finish();
    allTheSame(table);
  });

  it('is not upset by ten thousand broken inputs and messages', () => {
    const [, rogue] = table.clients;
    const chance = { seed: 8 };
    const junk = [null, 7, '', 'x'.repeat(100), '7f7f9', '\u0000', [], {}, { check: 4 }, { check: { seed: 3, tick: 600, hash: '00000000' } }, { result: { seed: 3, tick: 5, players: [] } }, { say: { nested: [1] } }];
    const pick = (): unknown => junk[Math.floor(nextRandom(chance) * junk.length)];
    table.passUntil(() => isRacing(table));
    for (let batch = 0; batch < 100; batch++) {
      for (let each = 0; each < 50; each++) {
        rogue.room.input(rogue.run.state.tick + 540 + Math.floor(nextRandom(chance) * 40), pick() as string);
        rogue.room.send(pick());
      }
      table.frame();
    }
    table.finish();
    allTheSame(table);
    expect(table.clients.map(({ link }) => link.hasDiverged)).toEqual([false, false, false]);
  });

  it('plays the record again when its race differs from that of whoever leads, and is right from then on', () => {
    table.passUntil(() => isRacing(table));
    const odd = table.clients[2];
    courseOf(odd).state.players[1].x += 0.01;
    const before = courseOf(odd);
    table.finish();
    expect(courseOf(odd)).not.toBe(before);
    expect(odd.link.hasDiverged).toBe(false);
    allTheSame(table);
  });

  it('warns and takes the result of whoever leads when playing it again does not help', () => {
    const odd = table.clients[2];
    const warned = vi.fn();
    odd.link.on('diverged', warned);
    odd.run = new OnlineRun(table.level, { ...odd.setup, rules: { slaps: false, items: false } }, odd.link as OnlineRoom);
    table.finish();
    expect(warned).toHaveBeenCalledOnce();
    expect(odd.events.filter(({ type }) => type === 'over')).toHaveLength(1);
    const [host, , other] = table.endings();
    expect(other.order).toEqual(host.order);
    expect(odd.run.state.players.map(({ finishedAt }) => finishedAt)).toEqual(table.clients[0].run.state.players.map(({ finishedAt }) => finishedAt));
  });

  it('moves the machines just as an unbroken reading of the record does', () => {
    table.finish();
    const [client] = table.clients;
    const again = new Course(table.level, client.setup, client.link.timelineOf(race.seed)!);
    while (!again.state.over) again.step();
    expect(fingerprint(again.state)).toBe(table.endings()[0].hash);
  });

  it('never pulls the own player back while the network is even', () => {
    table.passUntil(() => isRacing(table));
    const [{ run }] = table.clients;
    let farthest = 0;
    let [previous] = run.snapshot().places;
    for (let frame = 0; frame < 300; frame++) {
      table.frame();
      const [place] = run.snapshot().places;
      if (run.state.players[0].mode === 'running') farthest = Math.max(farthest, Math.hypot(place.x - previous.x, place.z - previous.z));
      previous = place;
    }
    expect(farthest).toBeGreaterThan(0);
    expect(farthest).toBeLessThan(0.2);
  });
});
