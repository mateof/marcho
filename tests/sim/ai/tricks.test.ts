import { describe, expect, it } from 'vitest';
import { createBot } from '../../../src/sim/ai/bots';
import type { BotMind } from '../../../src/sim/ai/mind';
import { SKILLS } from '../../../src/sim/ai/skill';
import { playTricks } from '../../../src/sim/ai/tricks';
import { observe } from '../../../src/sim/ai/view';
import { SHELL, SLAP } from '../../../src/sim/tricks/tables';
import type { ItemId } from '../../../src/sim/tricks/types';
import { DIFFICULTIES, type Difficulty, type PlayerInput } from '../../../src/sim/types';
import { STILL } from '../../support/arena';
import { bodyAt, trickArena, type TrickArena } from '../../support/trickArena';

const BOT = 1;
const MINDS = 400;

function facing(gap: number): TrickArena {
  const arena = trickArena(2);
  arena.placeAt(BOT, 4);
  arena.placeAt(0, 4, gap);
  for (const player of arena.state.players) Object.assign(player, { facingX: 1, facingZ: 0 });
  return arena;
}

function mindFor({ level }: TrickArena, skill: Difficulty = 'hard', seed = 0): BotMind {
  const mind = createBot(level, skill, BOT);
  mind.passages = Array.from(level.passages);
  mind.seed = Math.imul(seed + 1, 7919);
  return mind;
}

function plays({ level, state }: TrickArena, mind: BotMind, ticks: number): PlayerInput[] {
  return Array.from({ length: ticks }, () => {
    const input = playTricks(mind, observe(level, state, BOT), STILL);
    state.tick += 1;
    return input;
  });
}

function shareOf(skill: Difficulty, does: (mind: BotMind) => boolean): number {
  const arena = facing(1);
  return Array.from({ length: MINDS }, (_, seed) => mindFor(arena, skill, seed)).filter(does).length / MINDS;
}

const firstUse = (inputs: readonly PlayerInput[]): number => inputs.findIndex(({ item }) => item);

describe('how the rivals use the items', () => {
  it('leaves the buttons alone in a race without tricks', () => {
    const { level, state } = trickArena(2, { slaps: false, items: false });
    const mind = mindFor({ level } as TrickArena);
    expect(observe(level, state, BOT).tricks).toBeNull();
    expect(playTricks(mind, observe(level, state, BOT), STILL)).toBe(STILL);
  });

  it('holds an item for a second before using it, even with somebody right in front', () => {
    const arena = facing(6);
    arena.state.players[BOT].item = 'vieira';
    const used = firstUse(plays(arena, mindFor(arena), 120));
    expect(used).toBeGreaterThanOrEqual(60);
    expect(used).toBeLessThan(60 + SKILLS.hard.reactionTicks + 2);
  });

  it('takes a while to aim at who has just come into line, more the clumsier it is', () => {
    const delays = DIFFICULTIES.map((skill) => {
      const arena = facing(-6);
      arena.state.players[BOT].item = 'vieira';
      const mind = mindFor(arena, skill);
      expect(firstUse(plays(arena, mind, 100))).toBe(-1);
      arena.placeAt(0, 4, 6);
      return firstUse(plays(arena, mind, 100));
    });
    DIFFICULTIES.forEach((skill, index) => {
      expect(delays[index]).toBeGreaterThanOrEqual(SKILLS[skill].reactionTicks);
      expect(delays[index]).toBeLessThan(SKILLS[skill].reactionTicks + 2);
    });
  });

  it('does not aim at who is behind, and gets rid of the shell in the end so as not to keep the hand busy', () => {
    const arena = facing(-6);
    arena.state.players[BOT].item = 'vieira';
    const used = firstUse(plays(arena, mindFor(arena), 700));
    expect(used).toBeGreaterThanOrEqual(600);
    expect(used).toBeLessThan(603);
  });

  it('waits for its shell to stop before throwing another', () => {
    const arena = facing(6);
    arena.state.players[BOT].item = 'vieira';
    arena.state.tricks!.bodies = [{ ...bodyAt(0, 0), trick: 'vieira', by: BOT }];
    expect(firstUse(plays(arena, mindFor(arena), 120))).toBe(-1);
  });

  it('keeps the queimada while it runs freely', () => {
    const arena = facing(6);
    arena.state.players[BOT].item = 'queimada';
    expect(firstUse(plays(arena, mindFor(arena), 700))).toBe(-1);
  });

  it('presses and lets go, so that the button is always read', () => {
    const arena = facing(6);
    arena.state.players[BOT].item = 'vieira' satisfies ItemId;
    const inputs = plays(arena, mindFor(arena), 90).slice(-10);
    expect(new Set(inputs.map(({ item }) => item))).toEqual(new Set([true, false]));
  });
});

describe('how the rivals slap', () => {
  it('decides once for each encounter, as often as its skill says', () => {
    for (const skill of DIFFICULTIES) {
      const arena = facing(1);
      const share = shareOf(skill, (mind) => plays(arena, mind, 20).some(({ act }) => act));
      expect(Math.abs(share - SKILLS[skill].slaps)).toBeLessThan(0.08);
    }
  });

  it('leaves alone who has been slapped twice in the last minute, whoever did it', () => {
    const arena = facing(1);
    arena.state.tick = 3000;
    const hit = { victim: 0, by: 0, trick: 'slap' } as const;
    arena.state.tricks!.hits = [{ ...hit, tick: 600 }];
    expect(shareOf('hard', (mind) => plays(arena, mind, 2).some(({ act }) => act))).toBeGreaterThan(0.4);
    arena.state.tricks!.hits.push({ ...hit, tick: 700 });
    arena.state.tick = 3000;
    expect(shareOf('hard', (mind) => plays(arena, mind, 2).some(({ act }) => act))).toBe(0);
  });
});

describe('how the rivals dodge', () => {
  it('jumps a slap as often as its skill says', () => {
    for (const skill of DIFFICULTIES) {
      const arena = facing(-1);
      const share = shareOf(skill, (mind) => {
        arena.state.tricks!.slaps = [{ by: 0, victim: BOT, ticksLeft: SLAP.warnTicks }];
        const inputs = Array.from({ length: SLAP.warnTicks }, () => {
          const [input] = plays(arena, mind, 1);
          arena.state.tricks!.slaps[0].ticksLeft -= 1;
          return input;
        });
        return inputs.some(({ jump }) => jump);
      });
      expect(Math.abs(share - SKILLS[skill].dodges)).toBeLessThan(0.08);
    }
  });

  it('jumps a shell when it is about to arrive, not as soon as it is seen', () => {
    const arena = facing(-6);
    const { x, z } = arena.state.players[BOT];
    const jumpsWith = (gap: number): boolean => {
      arena.state.tricks!.bodies = [{ ...bodyAt(x - gap, z), trick: 'vieira', by: 0, vx: SHELL.speed }];
      return shareOf('hard', (mind) => plays(arena, mind, 2).some(({ jump }) => jump)) > 0.8;
    };
    expect(jumpsWith(5)).toBe(false);
    expect(jumpsWith(1.6)).toBe(true);
    arena.state.tricks!.bodies[0].vx = -SHELL.speed;
    expect(shareOf('hard', (mind) => plays(arena, mind, 2).some(({ jump }) => jump))).toBe(0);
  });
});
