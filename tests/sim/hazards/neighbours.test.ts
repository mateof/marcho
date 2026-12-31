import { describe, expect, it } from 'vitest';
import { HAZARD_VARIANTS, mechanicOf } from '../../../src/sim/hazards';
import { BOOST, MAZE, PENALTY, PLAYER } from '../../../src/sim/tuning';
import { DIFFICULTIES } from '../../../src/sim/types';
import { arenaWith, EASTWARDS, JUMPING, STILL } from '../../support/arena';

const ACTING = { ...STILL, act: true };

describe('the octopus', () => {
  it('never grabs whoever stands still', () => {
    const { run, player, hazardX } = arenaWith('gaze');
    player.x = hazardX;
    expect(run(STILL, 420)).toEqual([]);
  });

  it('forgives the first moment of its gaze', () => {
    const { run, player, hazardX } = arenaWith('gaze', 199);
    player.x = hazardX;
    expect(run(EASTWARDS, 12)).toEqual([]);
    expect(run(STILL, 60)).toEqual([]);
  });

  it('grabs whoever is still in the air of a jump begun before it looked', () => {
    const { run, player, hazardX } = arenaWith('gaze', 199);
    player.x = hazardX;
    run(JUMPING, 1);
    expect(run(STILL, 30)).toContainEqual({ type: 'caught', player: 0, hazard: 0 });
  });

  it('takes whoever it grabs back to where they came in, and lets go', () => {
    const { run, player, hazardX } = arenaWith('gaze', 20);
    player.x = hazardX + 1;
    const events = run(EASTWARDS, PENALTY.stunTicks + 1);
    expect(events).toContainEqual({ type: 'caught', player: 0, hazard: 0 });
    expect(events).toContainEqual({ type: 'released', player: 0, hazard: 0 });
    expect(Math.abs(player.x - hazardX)).toBeGreaterThanOrEqual(mechanicOf('gaze').reach);
    expect(player.x).toBeLessThan(hazardX);
  });
});

describe('the wave', () => {
  it('carries away whoever it catches, always in its own direction', () => {
    for (const side of [-0.5, 0.5]) {
      const { run, player, hazardX } = arenaWith('wave', 210);
      player.x = hazardX + side;
      expect(run(STILL, 60)).toContainEqual({ type: 'shove', player: 0, hazard: 0 });
      run(STILL, PENALTY.stunTicks);
      expect(player.x).toBeGreaterThan(hazardX + side + 2);
    }
  });

  it('does nothing to whoever waits before the rocks or runs behind it', () => {
    const { run, player, hazardX } = arenaWith('wave', 0);
    player.x = hazardX - mechanicOf('wave').reach - 0.5;
    run(STILL, 20);
    expect(run(EASTWARDS, 90).filter(({ type }) => type === 'shove')).toEqual([]);
    expect(player.x).toBeGreaterThan(hazardX + mechanicOf('wave').reach);
  });
});

describe('the cockles', () => {
  it.each(DIFFICULTIES)('are crossed on %s with three jumps in a row, one thumb and no harm', (difficulty) => {
    const { run, player, hazardX } = arenaWith('sinking', 0, difficulty);
    const { reach } = mechanicOf('sinking');
    player.x = hazardX - reach - 0.2;
    const events = Array.from({ length: 3 }, () => {
      const jump = run({ ...EASTWARDS, jump: true }, 1);
      return [...jump, ...run(EASTWARDS, PLAYER.jumpTicks)];
    }).flat();
    expect(events.filter(({ type }) => type === 'jump')).toHaveLength(3);
    expect(events.filter(({ type }) => type === 'stun')).toEqual([]);
    expect(player.x).toBeGreaterThan(hazardX + reach);
  });

  it('slow down whoever walks, and bite after a second and a half on the ground', () => {
    const { run, player, hazardX } = arenaWith('sinking');
    player.x = hazardX - 4;
    const events = run(EASTWARDS, 90);
    expect(player.x - hazardX + 4).toBeLessThan(90 * PLAYER.speed * 0.5);
    expect(events).toContainEqual({ type: 'stun', player: 0, hazard: 0 });
  });
});

describe('the velvet crabs', () => {
  it('stun whoever stands in their way, claws up or down', () => {
    for (const offset of [0, 60]) {
      const { run, player, hazardX } = arenaWith('patrol', offset);
      player.x = hazardX;
      expect(run(STILL, 120)).toContainEqual({ type: 'stun', player: 0, hazard: 0 });
    }
  });

  it('can only be jumped with their claws down', () => {
    const { period } = HAZARD_VARIANTS.patrol;
    for (const [turn, passes] of [[0.25, true], [0.75, true], [0, false], [0.5, false]] as const) {
      const offset = turn * period;
      const crossed = Array.from({ length: 40 }, (_, wait) => {
        const { run, player, hazardX } = arenaWith('patrol', offset);
        player.x = hazardX + (turn < 0.5 ? -1 : 1) * 2.4;
        const heading = turn < 0.5 ? 1 : -1;
        const ahead = { ...EASTWARDS, x: EASTWARDS.x * heading };
        const events = [...run(ahead, wait), ...run({ ...ahead, jump: true }, 1), ...run(ahead, 50 - wait)];
        return !events.some(({ type }) => type === 'stun');
      });
      expect(crossed.includes(true), `phase ${offset}`).toBe(passes);
    }
  });
});

describe('Herminia', () => {
  it('answers a greeting with a push of speed and never takes what you carry', () => {
    const { run, player, hazardX } = arenaWith('greeting');
    player.x = hazardX - 2;
    player.armed = true;
    player.carries = 'chestnut';
    expect(run(ACTING, 1)).toContainEqual({ type: 'greet', player: 0, hazard: 0 });
    expect(player).toMatchObject({ armed: true, carries: 'chestnut', hasteTicks: BOOST.hasteTicks });
    const { x } = player;
    run(EASTWARDS, 60);
    expect(player.x - x).toBeGreaterThan(60 * PLAYER.speed);
  });

  it('holds whoever leaves without a word, and remembers who did greet', () => {
    const rude = arenaWith('greeting');
    rude.player.x = rude.hazardX - 2.7;
    expect(rude.run(EASTWARDS, 80)).toContainEqual({ type: 'caught', player: 0, hazard: 0 });
    const polite = arenaWith('greeting');
    polite.player.x = polite.hazardX - 2.7;
    polite.run(ACTING, 1);
    expect(polite.run(STILL, 400).filter(({ type }) => type === 'caught')).toEqual([]);
  });

  it('gives her push of speed only once', () => {
    const { run, player, hazardX } = arenaWith('greeting');
    player.x = hazardX;
    run(ACTING, 1);
    run(STILL, BOOST.hasteTicks);
    expect(run(ACTING, 1)).toContainEqual({ type: 'greet', player: 0, hazard: 0 });
    expect(player.hasteTicks).toBe(0);
  });
});

describe('Balbina', () => {
  it('leaves her partner one cell away in the direction of her spin, whichever side they came from', () => {
    for (const [offset, way] of [[10, 1], [226, -1]] as const) {
      for (const side of [-1, 1]) {
        const { run, player, hazardX } = arenaWith('dance', offset);
        player.x = hazardX + side;
        expect(run(STILL, 30)).toContainEqual({ type: 'caught', player: 0, hazard: 0 });
        expect(player.x).toBeCloseTo(hazardX + way * MAZE.cell);
        expect(player.mode).toBe('running');
      }
    }
  });

  it('lets people through during her pause', () => {
    const { run, player, hazardX } = arenaWith('dance', 168);
    player.x = hazardX - 1.4;
    expect(run(EASTWARDS, 40)).toEqual([]);
    expect(player.x).toBeGreaterThan(hazardX + 1.3);
  });
});

describe('Remedios', () => {
  it('gives a loaf only to whoever jumps over the peel while it is out', () => {
    for (const [offset, isGiven] of [[5, true], [80, false]] as const) {
      const { run, player, hazardX } = arenaWith('bakerPeel', offset);
      player.x = hazardX - 1.2;
      const events = [...run({ ...EASTWARDS, jump: true }, 1), ...run(EASTWARDS, 30)];
      expect(events.some(({ type }) => type === 'loaf')).toBe(isGiven);
      expect(player.carries).toBe(isGiven ? 'loaf' : null);
    }
  });

  it('leaves full hands as they are', () => {
    const { run, player, hazardX } = arenaWith('bakerPeel', 5);
    player.x = hazardX - 1.2;
    player.armed = true;
    player.carries = 'chestnut';
    run({ ...EASTWARDS, jump: true }, 1);
    expect(run(EASTWARDS, 30).filter(({ type }) => type === 'loaf')).toEqual([]);
    expect(player.carries).toBe('chestnut');
  });
});

it('one jump clears either of the two tugs of the rope that Fuco pulls', () => {
  for (const tug of [0, 54]) {
    const { run, player, hazardX } = arenaWith('rope', tug);
    player.x = hazardX - 1.2;
    const events = [...run({ ...EASTWARDS, jump: true }, 1), ...run(EASTWARDS, 34)];
    expect(events.filter(({ type }) => type === 'reel')).toEqual([]);
    expect(player.x).toBeGreaterThan(hazardX + 0.7);
  }
});
