import type { MatchSetup } from '../../src/game/contract';
import { OnlineRun } from '../../src/game/OnlineRun';
import type { OnlineRace } from '../../src/net/shared';
import { OnlineRoom } from '../../src/net/OnlineRoom';
import type { BotMind } from '../../src/sim/ai/mind';
import { botInput, createBot } from '../../src/sim/ai/bots';
import { fingerprint } from '../../src/sim/fingerprint';
import { IDLE_INPUT, standingsOf } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import type { Level, PlayerInput, SimEvent } from '../../src/sim/types';
import { FakeClock, type FakeRoom, FakeServer, type Weather } from './fakeRoom';

const FRAME_MS = 1000 / 60;

export interface Client {
  room: FakeRoom;
  link: OnlineRoom;
  run: OnlineRun;
  setup: MatchSetup;
  events: SimEvent[];
  steer: (client: Client) => PlayerInput;
}

export function runner(level: Level, seat: number): (client: Client) => PlayerInput {
  const mind: BotMind = createBot(level, 'normal', seat + 10);
  let asked = -Infinity;
  let input = IDLE_INPUT;
  return ({ run }) => {
    if (run.state.tick >= 0 && run.state.tick > asked) input = botInput(level, run.state, seat, mind);
    asked = run.state.tick;
    return input;
  };
}

export class OnlineTable {
  readonly clock = new FakeClock();
  readonly server: FakeServer;
  readonly clients: Client[];
  readonly level: Level;

  constructor(
    readonly race: OnlineRace,
    weathers: readonly Weather[],
    seed = 1,
  ) {
    this.level = generateLevel(race.difficulty, race.seed, race.round, race.map);
    this.server = new FakeServer(this.clock, seed);
    this.clients = weathers.map((weather, seat) => this.seatClient(this.server.join(weather), seat));
    this.clock.pass(500);
    this.clients[0].link.startRace(race);
  }

  seatClient(room: FakeRoom, seat: number): Client {
    const link = new OnlineRoom(room, () => this.clock.now);
    const setup: MatchSetup = { ...this.race, own: seat, link };
    return { room, link, setup, run: new OnlineRun(this.level, setup, link), events: [], steer: runner(this.level, seat) };
  }

  frame(): void {
    this.clock.pass(FRAME_MS);
    for (const client of this.clients) {
      client.events.push(...client.run.advance(FRAME_MS / 1000));
      client.run.input = client.steer(client);
    }
  }

  pass(seconds: number): void {
    for (let frame = 0; frame < seconds * 60; frame++) this.frame();
  }

  passUntil(isDone: () => boolean, longest = 300): void {
    for (let frame = 0; frame < longest * 60 && !isDone(); frame++) this.frame();
    if (!isDone()) throw new Error(`Not done after ${longest} seconds`);
  }

  finish(): void {
    this.passUntil(() => this.clients.every(({ link }) => link.status === 'over'));
  }

  endings(): { hash: string; order: number[] }[] {
    return this.clients.map(({ run }) => ({ hash: fingerprint(run.state), order: standingsOf(this.level, run.state).map(({ player }) => player) }));
  }
}
