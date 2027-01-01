import { describe, expect, it } from 'vitest';
import { landBlows, turnOf } from '../../../src/sim/tricks/blows';
import { EFFECTS, TRICK_LIMITS, TRICKS } from '../../../src/sim/tricks/tables';
import { type Blow, TRICK_IDS, type TrickId, type Verdict } from '../../../src/sim/tricks/types';
import { seatOn } from '../../../src/sim/slides';
import type { PlayerState } from '../../../src/sim/types';
import { STILL } from '../../support/arena';
import { type TrickArena, trickArena } from '../../support/trickArena';

const STOPPED_BY_UMBRELLA: readonly TrickId[] = ['chestnut', 'loaf', 'orballo', 'vieira', 'tinta'];
const DODGED_BY_JUMPING: readonly TrickId[] = ['slap', 'fire', 'platano', 'vieira', 'polbo'];
const CLEARLY_UP = 18;

function land({ level, state }: TrickArena, ...blows: Partial<Blow>[]): Verdict[] {
  return landBlows(level, state, state.tricks!, blows.map((blow) => ({ victim: 0, by: 1, trick: 'tinta', distance: 1, ...blow })));
}

describe('the only door of the tricks', () => {
  it.each(TRICK_IDS)('gives with %s its effect, the respite, a line in the log and one event', (trick) => {
    const arena = trickArena(2);
    expect(land(arena, { trick })).toEqual(['hit']);
    const [victim] = arena.state.players;
    const { effect } = TRICKS[trick];
    expect(victim.effects[effect]).toBe(EFFECTS[effect].ticks);
    expect(victim.guardTicks).toBe(240);
    expect(arena.state.tricks!.hits).toEqual([{ tick: arena.state.tick, victim: 0, by: 1, trick }]);
    expect(arena.state.events).toEqual([{ type: 'trick', player: 0, trick, by: 1 }]);
  });

  it('stays shut the first ten seconds', () => {
    const arena = trickArena(2);
    arena.state.tick = 599;
    expect(land(arena, {})).toEqual(['unfair']);
    arena.state.tick = 600;
    expect(land(arena, {})).toEqual(['hit']);
  });

  it('stays shut three cells from an exit and opens at the fourth', () => {
    const arena = trickArena(2);
    const last = arena.level.exits[0].path.length - 1;
    arena.placeAt(0, last - 3);
    expect(land(arena, {})).toEqual(['unfair']);
    arena.placeAt(0, last - 4);
    expect(land(arena, {})).toEqual(['hit']);
  });

  it('stays shut inside a hazard', () => {
    const arena = trickArena(2, undefined, 'spikes');
    arena.placeAt(0, 5);
    expect(land(arena, {})).toEqual(['unfair']);
    arena.placeAt(0, 4);
    expect(land(arena, {})).toEqual(['hit']);
  });

  it.each<[string, Partial<PlayerState>]>([
    ['stunned', { mode: 'stunned' }],
    ['pulled by the thread', { mode: 'reeled' }],
    ['out', { mode: 'out' }],
    ['protected', { shieldTicks: 1 }],
    ['carried', { heldBy: 0 }],
    ['bitten', { bittenTicks: 1 }],
    ['falling', { fall: { into: 'drop', ticksLeft: 5, toX: 0, toZ: 0 } }],
    ['on a slide', { slide: seatOn(0) }],
  ])('stays shut for whoever is %s, and leaves no trace', (_, trouble) => {
    const arena = trickArena(2);
    Object.assign(arena.state.players[0], trouble);
    const before = JSON.stringify(arena.state);
    expect(land(arena, {})).toEqual(['unfair']);
    expect(JSON.stringify(arena.state)).toBe(before);
  });

  it.each(TRICK_IDS)('lets a jump dodge %s only if it comes along the ground or by hand', (trick) => {
    const arena = trickArena(2);
    arena.state.players[0].airTicks = CLEARLY_UP;
    const isDodged = DODGED_BY_JUMPING.includes(trick);
    expect(land(arena, { trick })).toEqual([isDodged ? 'jumped' : 'hit']);
    if (isDodged) expect(arena.state.events).toEqual([{ type: 'trickMisses', player: 0, trick, by: 1, why: 'jumped' }]);
  });

  it.each(TRICK_IDS)('spends the umbrella on %s only if it comes through the air, and once', (trick) => {
    const arena = trickArena(2);
    const [victim] = arena.state.players;
    victim.effects.umbrella = 100;
    const isStopped = STOPPED_BY_UMBRELLA.includes(trick);
    expect(land(arena, { trick })).toEqual([isStopped ? 'umbrella' : 'hit']);
    expect(victim.effects.umbrella).toBe(isStopped ? 0 : 100);
    if (!isStopped) return;
    expect(arena.state.events).toEqual([{ type: 'umbrellaFlips', player: 0, trick }]);
    expect(victim.guardTicks).toBe(0);
    expect(land(arena, { trick })).toEqual(['hit']);
  });

  it.each(TRICK_IDS)('tells that the blue flame has stopped %s, only while it burns and never to whoever is out', (trick) => {
    const arena = trickArena(2);
    const [victim] = arena.state.players;
    victim.effects.flame = 100;
    expect(land(arena, { trick })).toEqual(['unfair']);
    expect(arena.state.events).toEqual([{ type: 'flameGuards', player: 0, trick, by: 1 }]);
    arena.state.events = [];
    victim.mode = 'out';
    land(arena, { trick });
    Object.assign(victim, { mode: 'running', shieldTicks: 20 }).effects.flame = 0;
    land(arena, { trick });
    expect(arena.state.events).toEqual([]);
  });

  it('does not spend the umbrella on what would not hurt anyway', () => {
    const arena = trickArena(2);
    Object.assign(arena.state.players[0], { guardTicks: 5 });
    arena.state.players[0].effects.umbrella = 100;
    expect(land(arena, {})).toEqual(['spared']);
    expect(arena.state.players[0].effects.umbrella).toBe(100);
  });

  it('leaves at least four seconds between two tricks on the same player', () => {
    const arena = trickArena(2);
    land(arena, { trick: 'chestnut' });
    arena.run([STILL, STILL], TRICK_LIMITS.respiteTicks - 1);
    expect(land(arena, { trick: 'fire' })).toEqual(['spared']);
    arena.run([STILL, STILL], 1);
    expect(land(arena, { trick: 'fire' })).toEqual(['hit']);
  });

  it('leaves eight seconds between two slaps on the same player, whoever gives them, and only four after another trick', () => {
    const arena = trickArena(3);
    land(arena, { trick: 'chestnut' });
    arena.run([STILL, STILL, STILL], 240);
    expect(land(arena, { trick: 'slap' })).toEqual(['hit']);
    arena.run([STILL, STILL, STILL], 479);
    expect(land(arena, { trick: 'slap', by: 2 })).toEqual(['spared']);
    arena.run([STILL, STILL, STILL], 1);
    expect(land(arena, { trick: 'slap', by: 2 })).toEqual(['hit']);
  });

  it('gives nobody more than three tricks a minute, and the others are only a fright', () => {
    const arena = trickArena(2);
    for (let hit = 0; hit < 3; hit++) {
      expect(land(arena, { trick: 'chestnut' })).toEqual(['hit']);
      arena.run([STILL, STILL], 300);
    }
    arena.state.events = [];
    expect(land(arena, { trick: 'chestnut' })).toEqual(['spared']);
    expect(arena.state.events).toEqual([{ type: 'trickMisses', player: 0, trick: 'chestnut', by: 1, why: 'spared' }]);
    expect(land(arena, { victim: 1, by: 0, trick: 'chestnut' })).toEqual(['hit']);
    arena.run([STILL, STILL], 3600 - 900 - 1);
    expect(land(arena, { trick: 'chestnut' })).toEqual(['spared']);
    arena.run([STILL, STILL], 1);
    expect(land(arena, { trick: 'chestnut' })).toEqual(['hit']);
  });

  it('never puts two bad things on somebody at once, counting what a gull dropped', () => {
    const drizzled = trickArena(2);
    drizzled.state.players[0].effects.drizzled = 1;
    expect(land(drizzled, {})).toEqual(['spared']);
    const stained = trickArena(2);
    stained.state.players[0].stainTicks = 1;
    expect(land(stained, {})).toEqual(['spared']);
  });
});

describe('blows of the same tick', () => {
  it('land both ways when two players hit each other', () => {
    const arena = trickArena(2);
    expect(land(arena, { victim: 0, by: 1, trick: 'slap' }, { victim: 1, by: 0, trick: 'slap' })).toEqual(['hit', 'hit']);
  });

  it('leave only the nearest one on each victim, in whatever order they come', () => {
    for (const order of [[0, 1], [1, 0]]) {
      const arena = trickArena(3);
      const blows = [{ by: 1, distance: 1.1 }, { by: 2, distance: 0.4 }];
      land(arena, ...order.map((index) => ({ ...blows[index], trick: 'slap' as const })));
      expect(arena.state.tricks!.hits.map(({ by }) => by)).toEqual([2]);
    }
  });

  it.each([[[0, 1]], [[2, 3]], [[0, 1, 2]], [[1, 2, 3]], [[0, 1, 2, 3]]])('break a tie by the start of each player and the seed, as often for one as for another: %j', (places) => {
    const TIES = 4000;
    const turns = places.map(() => 0);
    const { state } = trickArena(places.length);
    places.forEach((place, index) => (state.players[index].place = place));
    for (let tie = 0; tie < TIES; tie++) {
      state.tick = 600 + tie;
      const first = places.map((_, index) => turnOf(state, state.tricks!, index));
      turns[first.indexOf(Math.min(...first))] += 1;
    }
    for (const wins of turns) expect(Math.abs(wins / TIES - 1 / places.length)).toBeLessThan(0.03);
  });

  it('break a tie the same way whatever the seats', () => {
    for (let tick = 600; tick < 640; tick++) {
      const winnerWith = (places: readonly number[]): number => {
        const arena = trickArena(3);
        arena.state.tick = tick;
        places.forEach((place, index) => (arena.state.players[index + 1].place = place));
        land(arena, { by: 1, trick: 'slap' }, { by: 2, trick: 'slap' });
        const [{ by }] = arena.state.tricks!.hits;
        return arena.state.players[by].place;
      };
      expect(winnerWith([1, 2])).toBe(winnerWith([2, 1]));
    }
  });

  it('leave a thing that hits only one with the nearest victim, and free the others for the next thing', () => {
    const arena = trickArena(4);
    const verdicts = land(
      arena,
      { victim: 0, by: 3, trick: 'vieira', distance: 0.5, body: 1 },
      { victim: 1, by: 3, trick: 'vieira', distance: 0.4, body: 1 },
      { victim: 1, by: 2, trick: 'slap', distance: 0.3 },
    );
    expect(verdicts).toEqual(['hit', 'spared', 'hit']);
  });
});
