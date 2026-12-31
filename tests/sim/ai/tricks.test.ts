import { describe, expect, it } from 'vitest';
import { botInput, createBot } from '../../../src/sim/ai/bots';
import { type BotMind, skillOf } from '../../../src/sim/ai/mind';
import { SKILLS } from '../../../src/sim/ai/skill';
import { playTricks } from '../../../src/sim/ai/tricks';
import { observe, visionRadiusOf } from '../../../src/sim/ai/view';
import { stepMatch } from '../../../src/sim/match';
import { SHELL, SLAP } from '../../../src/sim/tricks/tables';
import type { ItemId } from '../../../src/sim/tricks/types';
import { INPUT_RANGE, PLAYER } from '../../../src/sim/tuning';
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

  it('does not aim at who is behind, nor wastes the shell on an empty street however long it has held it', () => {
    const arena = facing(-6);
    arena.state.players[BOT].item = 'vieira';
    const mind = mindFor(arena);
    expect(firstUse(plays(arena, mind, 1500))).toBe(-1);
    arena.placeAt(0, 4, 6);
    expect(firstUse(plays(arena, mind, SKILLS.hard.reactionTicks + 2))).toBeGreaterThanOrEqual(0);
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

  it('drinks the queimada when a neighbour is going to keep it waiting a second and a half, and not for less', () => {
    const usesIt = (heldFor: number, isLong: boolean): boolean => {
      const arena = trickArena(2, undefined, 'spikes');
      arena.placeAt(BOT, 4);
      arena.state.players[BOT].item = 'queimada';
      const mind = mindFor(arena);
      const [hazard] = arena.level.hazards;
      mind.hazards[hazard.cell] = hazard;
      mind.encounter = { cell: hazard.cell, clockError: 0, hasStopped: true } as BotMind['encounter'];
      mind.tricks.longWait = { cell: hazard.cell, isLong };
      return firstUse(plays(arena, mind, heldFor)) >= 0;
    };
    expect(usesIt(70, true)).toBe(true);
    expect(usesIt(290, false)).toBe(false);
    expect(usesIt(310, false)).toBe(true);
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

  it('leaves alone for the rest of the race who has been slapped twice, whoever did it', () => {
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

const usedWithin = (arena: TrickArena, item: ItemId, ticks: number): number => {
  arena.state.players[BOT].item = item;
  return firstUse(plays(arena, mindFor(arena), ticks));
};

describe('when the rivals use each of the other items', () => {
  it('opens the umbrella when a gull, a flying thing or a shell is coming', () => {
    const calm = facing(6);
    expect(usedWithin(calm, 'paraugas', 200)).toBe(-1);
    const { x, z } = calm.state.players[BOT];
    const threatened = facing(6);
    threatened.state.tricks!.threats = [{ trick: 'tinta', by: 0, victim: BOT, x, z, ticksLeft: 400, isDodged: false }];
    expect(usedWithin(threatened, 'paraugas', 200)).toBeLessThan(63);
    const rolling = facing(6);
    rolling.state.tricks!.bodies = [{ ...bodyAt(x - 5, z), trick: 'vieira', by: 0, vx: SHELL.speed }];
    expect(usedWithin(rolling, 'paraugas', 200)).toBeLessThan(63);
  });

  it('does not open it for what it does not stop', () => {
    const arena = facing(6);
    const { x, z } = arena.state.players[BOT];
    arena.state.tricks!.threats = [{ trick: 'polbo', by: 0, victim: BOT, x, z, ticksLeft: 400, isDodged: false }];
    expect(usedWithin(arena, 'paraugas', 200)).toBe(-1);
  });

  it('puts on the garlic when the chaser wakes up because of it', () => {
    const arena = facing(6);
    const { state } = arena;
    state.players[BOT].item = 'allo';
    const mind = mindFor(arena);
    expect(firstUse(plays(arena, mind, 200))).toBe(-1);
    Object.assign(state.chaser, { x: state.players[BOT].x + 3, z: 0, mode: 'chasing', target: BOT });
    mind.alarmedAt = state.tick;
    expect(firstUse(plays(arena, mind, 10))).toBeGreaterThanOrEqual(0);
  });

  it('drinks and eats only with a long straight ahead', () => {
    for (const [item, cells] of [['herbas', 5], ['pemento', 4]] as const) {
      for (const isEnough of [true, false]) {
        const arena = facing(-6);
        arena.state.players[BOT].item = item;
        const mind = mindFor(arena);
        mind.path = arena.level.exits[0].path.slice(4, 4 + cells + (isEnough ? 1 : 0));
        expect(firstUse(plays(arena, mind, 120)) >= 0, `${item} ${isEnough}`).toBe(isEnough);
      }
    }
  });

  it('drops the skin when somebody comes close behind', () => {
    expect(usedWithin(facing(-5), 'platano', 120)).toBeGreaterThanOrEqual(60);
    expect(usedWithin(facing(5), 'platano', 120)).toBe(-1);
  });

  it('sends the cloud and the ink after five seconds', () => {
    for (const item of ['orballo', 'tinta'] as const) {
      const used = usedWithin(facing(6), item, 400);
      expect(used).toBeGreaterThanOrEqual(300);
      expect(used).toBeLessThan(303);
    }
  });

  it('stretches the arm as soon as somebody is within its reach', () => {
    expect(usedWithin(facing(6), 'polbo', 120)).toBeLessThan(63);
    expect(usedWithin(facing(-6), 'polbo', 120)).toBe(-1);
  });

  it('throws the chestnut at a rival only if no chaser waits further on', () => {
    for (const isNeeded of [false, true]) {
      const arena = facing(3);
      Object.assign(arena.state.players[BOT], { armed: true, carries: 'chestnut' });
      arena.state.chaser.x = -900;
      const mind = mindFor(arena);
      mind.path = [7, 8, 9];
      mind.briefing.zone = isNeeded ? [9] : [];
      expect(plays(arena, mind, 4).some(({ act }) => act)).toBe(!isNeeded);
    }
  });
});

describe('how the rivals dodge what comes from the others', () => {
  const RUNNING: PlayerInput = { ...STILL, x: INPUT_RANGE };

  function dodgesWith(skill: Difficulty, change: (arena: TrickArena) => void, isDodge: (input: PlayerInput) => boolean, input = RUNNING): number {
    const arena = facing(6);
    const self = arena.state.players[BOT];
    self.vx = PLAYER.speed;
    change(arena);
    const does = (mind: BotMind): boolean => isDodge(playTricks(mind, observe(arena.level, arena.state, BOT), input));
    return Array.from({ length: MINDS }, (_, seed) => mindFor(arena, skill, seed)).filter(does).length / MINDS;
  }

  const ahead = (arena: TrickArena, gap: number): { x: number; z: number } => ({ x: arena.state.players[BOT].x + gap, z: arena.state.players[BOT].z });

  it.each(DIFFICULTIES)('jumps the arm, the skin and the fire, and stops before the ring, as often as its skill says: %s', (skill) => {
    const near = (share: number): void => expect(Math.abs(share - SKILLS[skill].dodges)).toBeLessThan(0.08);
    const jumps = ({ jump }: PlayerInput): boolean => jump;
    near(dodgesWith(skill, ({ state }) => {
      state.tricks!.threats = [{ trick: 'polbo', by: 0, victim: BOT, x: 0, z: 0, ticksLeft: 20, isDodged: false }];
    }, jumps));
    near(dodgesWith(skill, (arena) => {
      arena.state.tricks!.bodies = [bodyAt(ahead(arena, 1).x, 0)];
    }, jumps));
    near(dodgesWith(skill, (arena) => {
      arena.state.tricks!.bodies = [{ ...bodyAt(ahead(arena, 2).x, 0), trick: 'fire', by: 0 }];
    }, jumps));
    near(dodgesWith(skill, (arena) => {
      arena.state.tricks!.threats = [{ trick: 'chestnut', by: 0, victim: BOT, ...ahead(arena, 1), ticksLeft: 20, isDodged: false }];
    }, ({ x }) => x === 0));
  });

  it('does not jump a skin that is still far away', () => {
    const jumps = dodgesWith('hard', (arena) => {
      arena.state.tricks!.bodies = [bodyAt(ahead(arena, 4).x, 0)];
    }, ({ jump }) => jump);
    expect(jumps).toBe(0);
  });
});

describe('a rival stained with ink', () => {
  it('sees less than half as far, reacts ten ticks later and errs twice as much', () => {
    const { level, state } = facing(6);
    const clear = visionRadiusOf(level, state.players[BOT]);
    state.players[BOT].effects.inked = 100;
    expect(visionRadiusOf(level, state.players[BOT]) / clear).toBeCloseTo(0.45);
    for (const skill of DIFFICULTIES) {
      const mind = mindFor({ level } as TrickArena, skill);
      mind.isInked = true;
      expect(skillOf(mind)).toMatchObject({
        reactionTicks: SKILLS[skill].reactionTicks + 10,
        timingError: SKILLS[skill].timingError * 2,
        dodges: SKILLS[skill].dodges / 2,
      });
    }
  });

  it.each(DIFFICULTIES)('loses at least three quarters of a second on an open street: %s', (skill) => {
    const ticksWith = (inked: number): number => {
      const { level, state } = trickArena(1);
      state.tricks!.baskets = [];
      const mind = createBot(level, skill, 0);
      mind.passages = Array.from(level.passages);
      Object.assign(mind, { sureOfTheWay: true, hesitatesUntil: 0 });
      state.players[0].effects.inked = inked;
      const start = state.tick;
      while (state.players[0].mode !== 'out' && state.tick < start + 3000) stepMatch(level, state, [botInput(level, state, 0, mind)]);
      return state.tick - start;
    };
    expect(ticksWith(120) - ticksWith(0)).toBeGreaterThanOrEqual(45);
  });
});
