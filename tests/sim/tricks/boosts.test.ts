import { describe, expect, it } from 'vitest';
import { EAST } from '../../../src/sim/maze/grid';
import { isHot } from '../../../src/sim/tricks/peppers';
import { swayAt } from '../../../src/sim/tricks/sway';
import { FIRE, SWAY } from '../../../src/sim/tricks/tables';
import { PLAYER } from '../../../src/sim/tuning';
import type { PlayerInput, SimEvent } from '../../../src/sim/types';
import { EASTWARDS, STILL } from '../../support/arena';
import { trickArena, type TrickArena } from '../../support/trickArena';

const USING: PlayerInput = { ...STILL, item: true };

function eating(isHotOne: boolean, players = 2): TrickArena {
  const arena = trickArena(players);
  const { state } = arena;
  state.tricks!.baskets = [];
  state.players.forEach((player, index) => {
    arena.placeAt(index, 5, index * 2);
    Object.assign(player, { facingX: 1, facingZ: 0, item: index === 0 ? 'pemento' : null });
  });
  while (isHot(state.tricks!, state.tick + 1, state.players[0].place) !== isHotOne) state.tick += 1;
  return arena;
}

const ofTrick = (events: readonly SimEvent[], type: SimEvent['type']): SimEvent[] => events.filter((event) => event.type === type);

describe('a Padrón pepper', () => {
  it('burns one time in three, whatever the seed', () => {
    for (const seed of [1, 77, 4242]) {
      const { tricks } = trickArena(1).state;
      Object.assign(tricks!, { seed });
      const hot = Array.from({ length: 1000 }, (_, use) => isHot(tricks!, 600 + use * 97, use % 4)).filter(Boolean).length;
      expect(Math.abs(hot / 1000 - 1 / 3)).toBeLessThan(0.03);
    }
  });

  it('gives two seconds at one point four times the pace when it does not burn', () => {
    const { state, run } = eating(false, 1);
    run([USING], 1);
    expect(state.players[0].effects.pepper).toBe(120);
    run([EASTWARDS], 30);
    expect(state.players[0].vx).toBeCloseTo(PLAYER.speed * 1.4);
    expect(state.tricks!.threats).toEqual([]);
  });

  it('gives no pace when it burns: half a second of red face and one of fire', () => {
    const { state, run } = eating(true);
    expect(run([USING, STILL], 1)).toContainEqual({ type: 'pepperBurns', player: 0 });
    expect(state.players[0].effects.pepper).toBe(0);
    expect(ofTrick(run([STILL, STILL], 30), 'trick')).toEqual([]);
    expect(ofTrick(run([STILL, STILL], 1), 'trick')).toEqual([{ type: 'trick', player: 1, trick: 'fire', by: 0 }]);
    expect(state.players[1].effects.scalded).toBe(60);
    run([STILL, STILL], FIRE.ticks);
    expect(state.tricks!.bodies).toEqual([]);
  });

  it('breathes three units ahead of the mouth, and neither behind, further nor through a wall', () => {
    const burnsAt = (aside: number, change: (arena: TrickArena) => void = () => {}): boolean => {
      const arena = eating(true);
      arena.placeAt(1, 5, aside);
      change(arena);
      return ofTrick([...arena.run([USING, STILL], 1), ...arena.run([STILL, STILL], 90)], 'trick').length > 0;
    };
    expect(burnsAt(FIRE.reach - 0.1)).toBe(true);
    expect(burnsAt(FIRE.reach + 0.1)).toBe(false);
    expect(burnsAt(-1)).toBe(false);
    expect(
      burnsAt(2, ({ level }) => {
        level.exits.push({ ...level.exits[0], cell: level.exits[0].path[0] });
        level.passages[level.exits[0].path[5]] &= ~(1 << EAST);
      }),
    ).toBe(false);
  });

  it('burns each rival only once', () => {
    const { run } = eating(true);
    expect(ofTrick([...run([USING, STILL], 1), ...run([STILL, STILL], 90)], 'trick')).toHaveLength(1);
  });
});

describe('the herb liqueur', () => {
  function tipsy(): TrickArena {
    const arena = trickArena(1);
    arena.state.tricks!.baskets = [];
    arena.placeAt(0, 2);
    arena.state.players[0].item = 'herbas';
    arena.run([USING], 1);
    return arena;
  }

  it('runs at half as much again for three seconds', () => {
    const { state, run } = tipsy();
    expect(state.players[0].effects.herbs).toBe(180);
    run([EASTWARDS], 14);
    expect(state.players[0].vx).toBeCloseTo(PLAYER.speed * 1.5);
    state.players[0].x = 0;
    run([STILL], 166);
    expect(state.players[0].effects.herbs).toBe(0);
  });

  it('sways seven tenths to each side every second and a fifth, and comes back to the middle', () => {
    const offsets: number[] = [];
    let offset = 0;
    for (let left = 180; left > 180 - SWAY.ticks; left--) offsets.push((offset += swayAt(left)));
    expect(Math.max(...offsets)).toBeCloseTo(SWAY.width);
    expect(Math.min(...offsets)).toBeCloseTo(-SWAY.width);
    expect(offset).toBeCloseTo(0);
  });

  it('grazes the walls twice at most when nobody corrects it, even starting beside one', () => {
    for (const z of [-0.95, -0.5, 0, 0.5, 0.95]) {
      const { state, run } = tipsy();
      state.players[0].x = -1.5;
      state.players[0].z = z;
      let grazes = 0;
      for (let tick = 0; tick < 178; tick++) {
        const before = state.players[0].effects.grazed;
        run([EASTWARDS], 1);
        if (state.players[0].effects.grazed > before) grazes++;
        if (state.players[0].x > 14) state.players[0].x -= 9.6;
      }
      expect(grazes).toBeLessThanOrEqual(2);
    }
  });

  it('is run without grazing by whoever pushes the other way', () => {
    const { state, run } = tipsy();
    let grazed = 0;
    for (let tick = 0; tick < 178; tick++) {
      const lateral = state.players[0].z;
      run([{ ...EASTWARDS, z: Math.round(-Math.sign(lateral) * Math.min(1, Math.abs(lateral) * 2) * EASTWARDS.x) }], 1);
      grazed += state.players[0].effects.grazed;
      if (state.players[0].x > 14) state.players[0].x -= 9.6;
    }
    expect(grazed).toBe(0);
  });

  it('costs three tenths at seven tenths of the pace to graze a wall', () => {
    const { state, run } = tipsy();
    state.players[0].z = 0.95;
    state.players[0].x = 9.6;
    run([EASTWARDS], 1);
    expect(state.players[0].effects.grazed).toBeGreaterThan(16);
    run([STILL], 17);
    expect(state.players[0].effects.grazed).toBe(0);
  });

  it('does not push whoever stands still', () => {
    const { state, run } = tipsy();
    run([STILL], 60);
    expect(state.players[0].z).toBe(0);
  });
});
