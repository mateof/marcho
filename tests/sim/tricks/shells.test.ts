import { describe, expect, it } from 'vitest';
import { isExposed, shieldLeft } from '../../../src/sim/setbacks';
import { centreX } from '../../../src/sim/space';
import { grant } from '../../../src/sim/tricks/effects';
import { SHELL } from '../../../src/sim/tricks/tables';
import type { PlayerInput, SimEvent } from '../../../src/sim/types';
import { EASTWARDS, STILL } from '../../support/arena';
import { trickArena, type TrickArena } from '../../support/trickArena';

const USING: PlayerInput = { ...STILL, item: true };
const JUMPING: PlayerInput = { ...STILL, jump: true };

function thrown(players: number, victimAt = 6, isRolling = true): TrickArena & { still: PlayerInput[] } {
  const arena = trickArena(players);
  arena.state.tricks!.baskets = [];
  Object.assign(arena.state.players[0], { item: 'vieira', facingX: 1, facingZ: 0 });
  if (players > 1) arena.placeAt(1, victimAt);
  if (players > 2) arena.placeAt(2, 2);
  const still = arena.state.players.map(() => STILL);
  arena.run([USING, ...still.slice(1)], 1);
  if (isRolling) {
    arena.run(still, SHELL.spinTicks);
    arena.state.tricks!.bodies.forEach((shell) => (shell.warned = []));
  }
  return { ...arena, still };
}

const ofTrick = (events: readonly SimEvent[], type: SimEvent['type']): SimEvent[] => events.filter((event) => event.type === type);

describe('a scallop', () => {
  it('rolls at ten units a second along the corridor and lasts three seconds', () => {
    const { state, run, still } = thrown(1);
    const [shell] = state.tricks!.bodies;
    const { x } = shell;
    run(still, 30);
    expect(state.tricks!.bodies[0].x - x).toBeCloseTo(5);
    state.players[0].shieldTicks = 1000;
    state.tricks!.bodies[0].vx *= -1;
    state.tricks!.bodies[0].x -= 1;
    run(still, 149);
    expect(state.tricks!.bodies).toHaveLength(1);
    run(still, 1);
    expect(state.tricks!.bodies).toEqual([]);
  });

  it('warns whoever has it coming, seats them for seven tenths and stops there', () => {
    const { state, run, still } = thrown(3);
    const events = run(still, 60);
    expect(events).toContainEqual({ type: 'trickWarns', player: 1, trick: 'vieira', by: 0 });
    expect(ofTrick(events, 'trick')).toEqual([{ type: 'trick', player: 1, trick: 'vieira', by: 0 }]);
    expect(state.tricks!.bodies).toEqual([]);
    const seatedFor = ofTrick(run(still, 60), 'effectEnds').length;
    expect(seatedFor).toBe(1);
  });

  it('takes the controls away while seated', () => {
    const { state, run, still } = thrown(2);
    while (state.players[1].effects.seated === 0) run(still, 1);
    const { x } = state.players[1];
    run([STILL, EASTWARDS], 41);
    expect(state.players[1].x).toBeCloseTo(x);
    run([STILL, EASTWARDS], 20);
    expect(state.players[1].x).toBeGreaterThan(x + 0.5);
  });

  it('is jumped over, and counts as one escape however long it is under the feet', () => {
    const { state, run, still } = thrown(2);
    while (state.tricks!.bodies[0].x < state.players[1].x - 2) run(still, 1);
    const events = run([STILL, JUMPING], 30);
    expect(ofTrick(events, 'trickMisses')).toEqual([{ type: 'trickMisses', player: 1, trick: 'vieira', by: 0, why: 'jumped' }]);
    expect(ofTrick(events, 'trick')).toEqual([]);
    expect(state.tricks!.bodies).toHaveLength(1);
  });

  it('passes by whoever keeps to the other side of the corridor', () => {
    const { state, run, still } = thrown(2);
    state.tricks!.bodies[0].z = 0.8;
    state.players[1].z = -0.3;
    expect(ofTrick(run(still, 60), 'trick')).toEqual([]);
  });

  it('spins twenty ticks in the hand of whoever throws it, who runs on meanwhile, and already warns whoever is in line', () => {
    const { state, run } = thrown(2, 5, false);
    const [shell] = state.tricks!.bodies;
    const [thrower] = state.players;
    const from = thrower.x;
    const events = run([EASTWARDS, STILL], SHELL.spinTicks - 1);
    expect(thrower.x).toBeGreaterThan(from + 1);
    expect(shell).toMatchObject({ x: thrower.x, z: thrower.z });
    expect(events).toContainEqual({ type: 'trickWarns', player: 1, trick: 'vieira', by: 0 });
    run([EASTWARDS, STILL], 3);
    expect(shell.x).toBeGreaterThan(thrower.x + 0.1);
  });

  it.each([0.5, 0.8, 1.4, 2])('gives whoever has it coming at least twenty ticks, even from %d away', (gap) => {
    const { state, run, placeAt } = trickArena(2);
    state.tricks!.baskets = [];
    placeAt(0, 4);
    placeAt(1, 4, gap);
    Object.assign(state.players[0], { item: 'vieira', facingX: 1, facingZ: 0 });
    const warnedAt = state.tick;
    expect(ofTrick(run([USING, STILL], 2), 'trickWarns')).toHaveLength(1);
    for (let tick = 0; tick < 100 && state.players[1].effects.seated === 0; tick++) run([STILL, STILL], 1);
    expect(state.players[1].effects.seated).toBeGreaterThan(0);
    expect(state.tick - warnedAt).toBeGreaterThanOrEqual(20);
  });

  it('turns with whoever throws it, and leaves the way they look when it goes', () => {
    const { state, run } = thrown(1, 6, false);
    const WESTWARDS = { ...STILL, x: -EASTWARDS.x };
    run([WESTWARDS], SHELL.spinTicks + 1);
    expect(state.tricks!.bodies[0].vx).toBeLessThan(0);
  });

  it('falls to nothing if whoever throws it is knocked out before it goes', () => {
    const { state, run, still } = thrown(2, 5, false);
    Object.assign(state.players[0], { mode: 'stunned', modeTicks: 60 });
    expect(ofTrick(run(still, 60), 'trick')).toEqual([]);
    expect(state.tricks!.bodies).toEqual([]);
  });

  it('seats only one of two who run side by side', () => {
    const { state, run, still } = thrown(3, 6);
    const [, one, other] = state.players;
    Object.assign(other, { x: one.x, z: 0.2 });
    one.z = -0.2;
    expect(ofTrick(run(still, 60), 'trick')).toHaveLength(1);
    expect(state.tricks!.bodies).toEqual([]);
  });

  it('does not warn whoever is behind a wall, and does it as soon as the way is open', () => {
    const { level, state, run, still } = thrown(2, 6);
    const wall = level.exits[0].path[5];
    const { passages } = level;
    const open = passages[wall];
    level.exits.push({ ...level.exits[0], cell: level.exits[0].path[0] });
    passages[wall] &= ~1;
    expect(ofTrick(run(still, 5), 'trickWarns')).toEqual([]);
    expect(state.tricks!.bodies[0].warned).toEqual([]);
    passages[wall] = open;
    expect(ofTrick(run(still, 1), 'trickWarns')).toEqual([{ type: 'trickWarns', player: 1, trick: 'vieira', by: 0 }]);
  });

  it('warns again whoever has it coming back after a bounce', () => {
    const { level, state, run, still } = thrown(2, 4);
    state.players[0].x = 0;
    const [shell] = state.tricks!.bodies;
    level.exits.push({ ...level.exits[0], cell: level.exits[0].path[0] });
    level.passages[level.exits[0].path[6]] &= ~1;
    shell.x = state.players[1].x + 1;
    shell.passed = [];
    shell.warned = [{ victim: 1, tick: state.tick }];
    const events = run(still, 40);
    expect(ofTrick(events, 'trickWarns')).toEqual([{ type: 'trickWarns', player: 1, trick: 'vieira', by: 0 }]);
  });

  it('comes back after hitting a wall, does nothing to whoever threw it until the second, and dies at the fourth', () => {
    const { level, state, run, still } = thrown(1);
    const wall = 5;
    const side = level.exits[0].path[wall];
    level.passages[side] &= ~1;
    const back = level.exits[0].path[2];
    level.passages[back] &= ~0b0100;
    level.exits.push({ ...level.exits[0], cell: level.exits[0].path[0] });
    const [shell] = state.tricks!.bodies;
    while (shell.vx > 0) run(still, 1);
    expect(shell.x).toBeLessThanOrEqual(centreX(level.size, side) + 1.3 - SHELL.radius + 1e-9);
    expect(shell.bouncesLeft).toBe(2);
    const known: [SimEvent['type'], number][] = [];
    while (state.tricks!.bodies.length > 0) {
      for (const { type } of run(still, 1)) if (type === 'trickWarns' || type === 'trick') known.push([type, shell.bouncesLeft]);
      if (shell.bouncesLeft === 1) level.passages[back] |= 0b0100;
    }
    expect(known).toEqual([
      ['trickWarns', 1],
      ['trick', 1],
    ]);

    const short = thrown(1);
    for (const step of [3, 5]) short.level.passages[short.level.exits[0].path[step]] &= ~0b0101;
    short.level.passages[short.level.exits[0].path[4]] &= ~0b0101;
    short.state.players[0].shieldTicks = 1000;
    let bounces = 0;
    let way = 1;
    while (short.state.tricks!.bodies.length > 0) {
      short.run(short.still, 1);
      const [rolling] = short.state.tricks!.bodies;
      if (rolling && Math.sign(rolling.vx) !== way) {
        way = -way;
        bounces += 1;
      }
    }
    expect(bounces).toBe(3);
  });

  it('comes back from a near wall over whoever threw it, without hitting them before twenty ticks of warning', () => {
    const { level, state, run, still } = thrown(1);
    level.passages[level.exits[0].path[5]] &= ~1;
    level.exits.push({ ...level.exits[0], cell: level.exits[0].path[0] });
    state.players[0].x += 1.2;
    state.tricks!.bodies[0].bouncesLeft = 2;
    const events = run(still, 60);
    expect(ofTrick(events, 'trickWarns')).toContainEqual({ type: 'trickWarns', player: 0, trick: 'vieira', by: 0 });
    expect(state.tricks!.bodies[0].vx).toBeLessThan(0);
    expect(ofTrick(events, 'trick')).toEqual([]);
  });

  it.each([0, 10, 15, 19].flatMap((turnAt) => [-1, -2, -4].map((gap) => ({ turnAt, gap }))))(
    'gives twenty ticks also to whoever is $gap behind if the thrower turns at tick $turnAt of the spin',
    ({ turnAt, gap }) => {
      const { state, run, placeAt } = trickArena(2);
      state.tricks!.baskets = [];
      placeAt(0, 5);
      placeAt(1, 5, gap);
      Object.assign(state.players[0], { item: 'vieira', facingX: 1, facingZ: 0 });
      run([USING, STILL], 1);
      const WESTWARDS = { ...STILL, x: -EASTWARDS.x };
      const times = { trickWarns: -Infinity, trick: Infinity };
      for (let tick = 1; tick < 80; tick++) {
        for (const event of run([tick > turnAt && tick < turnAt + 3 ? WESTWARDS : STILL, STILL], 1)) {
          if ((event.type === 'trickWarns' || event.type === 'trick') && event.player === 1) times[event.type] = tick;
        }
      }
      expect(times.trickWarns).toBeGreaterThan(0);
      expect(times.trick - times.trickWarns).toBeGreaterThanOrEqual(20);
    },
  );

  it('hits a rival on the way back from the first wall, though not whoever threw it', () => {
    const { level, state, run, still, placeAt } = thrown(2, 4);
    placeAt(0, 5);
    level.passages[level.exits[0].path[6]] &= ~1;
    level.exits.push({ ...level.exits[0], cell: level.exits[0].path[0] });
    expect(ofTrick(run(still, 120), 'trick')).toEqual([{ type: 'trick', player: 1, trick: 'vieira', by: 0 }]);
    expect(state.players[0].effects.seated).toBe(0);
  });

  it('is stopped by an umbrella and goes past whoever nothing can hurt', () => {
    const covered = thrown(2);
    covered.state.players[1].effects.umbrella = 500;
    expect(covered.run(covered.still, 60)).toContainEqual({ type: 'umbrellaFlips', player: 1, trick: 'vieira' });
    expect(covered.state.tricks!.bodies).toEqual([]);
    const blessed = thrown(2);
    blessed.state.players[1].shieldTicks = 500;
    expect(ofTrick(blessed.run(blessed.still, 60), 'trick')).toEqual([]);
    expect(blessed.state.tricks!.bodies).toHaveLength(1);
  });

  it('is one at a time for each player, who keeps the next one until then', () => {
    const { state, run, still } = thrown(2);
    state.players[1].shieldTicks = 1000;
    state.players[0].item = 'vieira';
    run(still, 1);
    expect(run([USING, STILL], 1)).toContainEqual({ type: 'itemWaits', player: 0, item: 'vieira' });
    expect(state.players[0].item).toBe('vieira');
    state.players[1].item = 'vieira';
    run([STILL, USING], 1);
    expect(state.tricks!.bodies.map(({ by }) => by)).toEqual([0, 1]);
    run(still, 1);
  });

  it('goes along the corridor even when thrown looking at a wall', () => {
    const { state, run, placeAt } = trickArena(1);
    placeAt(0, 4);
    Object.assign(state.players[0], { item: 'vieira', facingX: 0.2, facingZ: 0.98 });
    state.tricks!.baskets = [];
    run([USING], 1);
    expect(state.tricks!.bodies[0]).toMatchObject({ vz: 0 });
    expect(state.tricks!.bodies[0].vx).toBeGreaterThan(0);
  });

  it('leaves by the exit without breaking anything', () => {
    const { level, state, run, placeAt } = trickArena(1);
    state.tricks!.baskets = [];
    placeAt(0, level.exits[0].path.length - 1);
    Object.assign(state.players[0], { item: 'vieira', facingX: 1, facingZ: 0 });
    run([USING], 1);
    run([STILL], SHELL.spinTicks + 20);
    expect(state.tricks!.bodies).toEqual([]);
  });
});

describe('the queimada', () => {
  it('protects for three seconds and then ends', () => {
    const { state, run } = trickArena(1);
    state.tricks!.baskets = [];
    state.players[0].item = 'queimada';
    expect(run([USING], 1)).toEqual([{ type: 'itemUsed', player: 0, item: 'queimada' }]);
    expect(state.players[0]).toMatchObject({ item: null });
    expect(shieldLeft(state.players[0])).toBe(180);
    run([STILL], 179);
    expect(shieldLeft(state.players[0])).toBe(1);
    expect(run([STILL], 1)).toEqual([{ type: 'effectEnds', player: 0, effect: 'flame' }]);
    expect(shieldLeft(state.players[0])).toBe(0);
  });

  it('lasts the same three seconds for whoever falls down a drop meanwhile', () => {
    const { state, run } = trickArena(1);
    const [player] = state.players;
    grant(player, 'flame');
    run([STILL], 100);
    player.fall = { into: 'drop', ticksLeft: 18, toX: player.x, toZ: player.z };
    run([STILL], 79);
    expect(isExposed(player)).toBe(false);
    run([STILL], 1);
    expect(isExposed(player)).toBe(true);
  });
});
