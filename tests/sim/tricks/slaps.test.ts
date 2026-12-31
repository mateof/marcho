import { describe, expect, it } from 'vitest';
import { grant } from '../../../src/sim/tricks/effects';
import { slapTargetOf } from '../../../src/sim/tricks/slaps';
import { SLAP } from '../../../src/sim/tricks/tables';
import { PLAYER } from '../../../src/sim/tuning';
import type { PlayerInput, SimEvent } from '../../../src/sim/types';
import { EASTWARDS, STILL } from '../../support/arena';
import { trickArena, type TrickArena } from '../../support/trickArena';

const ACTING: PlayerInput = { ...STILL, act: true };
const JUMPING: PlayerInput = { ...STILL, jump: true };
const SLAPS = { slaps: true, items: false };

function facing(gap: number, players = 2): TrickArena {
  const arena = trickArena(players, SLAPS);
  arena.state.players.forEach((player, index) => {
    arena.placeAt(index, 5, index === 0 ? 0 : gap + index * 0.01 - 0.01);
    Object.assign(player, { facingX: 1, facingZ: 0 });
  });
  return arena;
}

const of = (events: readonly SimEvent[], type: SimEvent['type']): SimEvent[] => events.filter((event) => event.type === type);

describe('a slap', () => {
  it('warns a third of a second before landing, enough for a person to jump,, makes the victim lose half a step and costs the slapper something too', () => {
    const { state, run } = facing(1);
    expect(run([ACTING, STILL], 1)).toEqual([{ type: 'trickWarns', player: 1, trick: 'slap', by: 0 }]);
    expect(run([STILL, STILL], SLAP.warnTicks - 1)).toEqual([]);
    expect(run([STILL, STILL], 1)).toEqual([{ type: 'trick', player: 1, trick: 'slap', by: 0 }]);
    expect(state.players[1].effects.slapped).toBe(60);
    expect(state.players[0].effects.winded).toBe(24);
    expect(state.players[1].mode).toBe('running');
  });

  it('holds back whoever raises the hand, who does not run past the slower victim ahead', () => {
    const { state, run } = facing(1);
    const [slapper, victim] = state.players;
    slapper.vx = PLAYER.speed;
    victim.vx = PLAYER.speed / 2;
    const HALF_PACE = { ...EASTWARDS, x: EASTWARDS.x / 2 };
    run([{ ...EASTWARDS, act: true }, HALF_PACE], 1);
    const events = run([EASTWARDS, HALF_PACE], SLAP.warnTicks);
    expect(slapper.x).toBeLessThan(victim.x);
    expect(events).toContainEqual({ type: 'trick', player: 1, trick: 'slap', by: 0 });
  });

  it.each([1, 6, 12, 15, 18, 20])('misses whoever runs ahead and jumps %i ticks after the warning, though the slapper stays behind', (reaction) => {
    const { state, run } = facing(1);
    for (const player of state.players) player.vx = PLAYER.speed;
    run([{ ...EASTWARDS, act: true }, EASTWARDS], 1);
    run([EASTWARDS, EASTWARDS], reaction - 1);
    const events = run([EASTWARDS, { ...EASTWARDS, jump: true }], SLAP.warnTicks + 1 - reaction);
    expect(events).toContainEqual({ type: 'trickMisses', player: 1, trick: 'slap', by: 0, why: 'jumped' });
    expect(of(events, 'trick')).toEqual([]);
  });

  it('slows the victim to seven tenths for a second', () => {
    const { state, run } = facing(1);
    run([ACTING, STILL], 1);
    run([STILL, STILL], SLAP.warnTicks);
    run([STILL, EASTWARDS], 30);
    expect(state.players[1].vx).toBeCloseTo(PLAYER.speed * 0.7);
  });

  it('starts within arm’s reach, in front and with no wall between', () => {
    const near = facing(SLAP.startReach - 0.01);
    expect(slapTargetOf(near.level, near.state, 0)).toBe(1);
    const far = facing(SLAP.startReach + 0.01);
    expect(slapTargetOf(far.level, far.state, 0)).toBeNull();
    const behind = facing(-1);
    expect(slapTargetOf(behind.level, behind.state, 0)).toBeNull();
    const aside = facing(0.5);
    aside.state.players[1].z = 0.6;
    expect(slapTargetOf(aside.level, aside.state, 0)).toBeNull();
    const walled = facing(1);
    walled.placeAt(0, 5, 1.2);
    walled.placeAt(1, 5, 2);
    expect(slapTargetOf(walled.level, walled.state, 0)).toBe(1);
    walled.level.exits.push({ ...walled.level.exits[0], cell: walled.level.exits[0].path[0] });
    walled.level.passages[walled.level.exits[0].path[5]] &= ~1;
    expect(slapTargetOf(walled.level, walled.state, 0)).toBeNull();
  });

  it('goes to the nearest one in front', () => {
    const { level, state, placeAt } = facing(1, 3);
    placeAt(1, 5, 1.2);
    placeAt(2, 5, 0.6);
    expect(slapTargetOf(level, state, 0)).toBe(2);
  });

  it('reaches a little further when it lands than when it starts, and no more', () => {
    for (const [gap, type] of [[SLAP.landReach - 0.02, 'trick'], [SLAP.landReach + 0.02, 'trickMisses']] as const) {
      const { run, placeAt } = facing(1);
      run([ACTING, STILL], 1);
      placeAt(1, 5, gap);
      expect(run([STILL, STILL], SLAP.warnTicks).map((event) => event.type)).toEqual([type]);
    }
  });

  it('misses whoever jumps in time, and still costs the same', () => {
    const { state, run } = facing(1);
    run([ACTING, STILL], 1);
    const events = run([STILL, JUMPING], SLAP.warnTicks);
    expect(of(events, 'trickMisses')).toEqual([{ type: 'trickMisses', player: 1, trick: 'slap', by: 0, why: 'jumped' }]);
    expect(state.players[1].effects.slapped).toBe(0);
    expect(state.players[0].effects.winded).toBe(24);
  });

  it('is ready again after six seconds, hit or miss', () => {
    const { level, state, run } = facing(1);
    run([ACTING, STILL], 1);
    run([STILL, STILL], SLAP.warnTicks + 480);
    Object.assign(state.players[1], { guardTicks: 0 });
    state.tricks!.hits = [];
    expect(slapTargetOf(level, state, 0)).toBe(1);
    state.tricks!.slapReadyAt[0] = state.tick + 1;
    expect(slapTargetOf(level, state, 0)).toBeNull();
    expect(run([ACTING, STILL], 1)).toEqual([{ type: 'trickWarns', player: 1, trick: 'slap', by: 0 }]);
    expect(state.tricks!.slapReadyAt[0]).toBe(state.tick + 360);
  });

  it('is not even offered to whoever has just been slapped by anybody, for eight seconds', () => {
    const { level, state, run } = facing(1, 3);
    run([ACTING, STILL, STILL], 1);
    run([STILL, STILL, STILL], SLAP.warnTicks);
    Object.assign(state.players[2], { x: state.players[1].x - 0.5 });
    const landedAt = state.tick;
    while (slapTargetOf(level, state, 2) === null) run([STILL, STILL, STILL], 1);
    expect(state.tick - landedAt).toBe(480);
  });

  it('costs nothing, not even the wait, when the victim gets somewhere safe during the warning', () => {
    const { level, state, run, placeAt } = facing(1);
    run([ACTING, STILL], 1);
    placeAt(0, level.exits[0].path.length - 4);
    placeAt(1, level.exits[0].path.length - 4, 1);
    expect(run([STILL, STILL], SLAP.warnTicks)).toEqual([]);
    expect(state.players[0].effects.winded).toBe(0);
    expect(state.tricks!.slapReadyAt[0]).toBeLessThanOrEqual(state.tick);
  });

  it('comes to nothing if the slapper is stunned before', () => {
    const { state, run } = facing(1);
    run([ACTING, STILL], 1);
    Object.assign(state.players[0], { mode: 'stunned', modeTicks: 40 });
    expect(of(run([STILL, STILL], 30), 'trick')).toEqual([]);
    expect(state.tricks!.slaps).toEqual([]);
  });

  it.each(['slipping', 'seated', 'gripped'] as const)('comes to nothing if the slapper is left helpless before: %s', (effect) => {
    const { state, run } = facing(1);
    run([ACTING, STILL], 1);
    grant(state.players[0], effect);
    expect(of(run([STILL, STILL], SLAP.warnTicks), 'trick')).toEqual([]);
    expect(state.tricks!.slaps).toEqual([]);
  });

  it('lands on both when they slap each other at once', () => {
    const { state, run } = facing(1);
    state.players[1].facingX = -1;
    run([ACTING, ACTING], 1);
    run([STILL, STILL], SLAP.warnTicks);
    expect(state.players.map(({ effects }) => effects.slapped)).toEqual([60, 60]);
  });

  it('comes before the item in the hand and after everything on the street', () => {
    const { state, run } = facing(1);
    state.players[0].item = 'queimada';
    run([ACTING, STILL], 1);
    expect(state.players[0].item).toBe('queimada');
    expect(state.tricks!.slaps).toHaveLength(1);
    run([STILL, STILL], 1);
    run([ACTING, STILL], 1);
    expect(state.players[0].item).toBeNull();
  });

  it('is not given with the button of the item', () => {
    const { state, run } = facing(1);
    run([{ ...STILL, item: true }, STILL], 1);
    expect(state.tricks!.slaps).toEqual([]);
  });

  it('does not exist without its rule, nor in the first ten seconds, nor near an exit', () => {
    const { level, state, run, placeAt } = facing(1);
    state.tricks!.rules.slaps = false;
    expect(slapTargetOf(level, state, 0)).toBeNull();
    expect(run([ACTING, STILL], 1)).toEqual([{ type: 'gesture', player: 0 }]);
    state.tricks!.rules.slaps = true;
    state.tick = 500;
    expect(slapTargetOf(level, state, 0)).toBeNull();
    state.tick = 700;
    const last = level.exits[0].path.length - 1;
    placeAt(0, last - 2);
    placeAt(1, last - 2, 1);
    expect(slapTargetOf(level, state, 0)).toBeNull();
  });
});
