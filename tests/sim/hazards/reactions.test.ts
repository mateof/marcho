import { describe, expect, it } from 'vitest';
import { hazardPose, HAZARD_VARIANTS, type HazardVariantId, mechanicOf } from '../../../src/sim/hazards';
import { TICK_RATE } from '../../../src/sim/tuning';
import { DIFFICULTIES, type Difficulty } from '../../../src/sim/types';
import { type Arena, arenaWith, EASTWARDS, STILL } from '../../support/arena';

const REACTION: Record<Difficulty, number> = { easy: 0.35, normal: 0.35, hard: 0.3 };
const FEWEST_CROSSED: Record<Difficulty, number> = { easy: 0.8, normal: 0.7, hard: 0.7 };
const JUMP_GAPS = [0.9, 1.1, 1.3, 1.5, 1.7, 1.9];
const HEADINGS = [1, -1] as const;
const LONGEST_WALK = 150;

function whenItCalmsDown(variant: HazardVariantId, half: 0 | 1, difficulty: Difficulty): Arena {
  const { period } = HAZARD_VARIANTS[variant];
  const isLastStrike = (offset: number): boolean =>
    hazardPose({ variant, offset }, 0).stage === 'active' && hazardPose({ variant, offset }, 1).stage !== 'active';
  const offsets = Array.from({ length: period }, (_, offset) => offset).filter(isLastStrike);
  return arenaWith(variant, offsets[half], difficulty);
}

function crosses(arena: Arena, reaction: number, heading: 1 | -1, start: number, jumpGap: number | null): boolean {
  const { level, state, player, hazardX, run } = arena;
  const [hazard] = level.hazards;
  const { reach, bodyAt } = mechanicOf(hazard.variant);
  const ahead = { ...EASTWARDS, x: EASTWARDS.x * heading };
  player.x = hazardX - heading * (reach + start);
  const events = run(STILL, reaction);
  let hasJumped = jumpGap === null;
  for (let tick = 0; tick < LONGEST_WALK && (player.x - hazardX) * heading <= reach; tick++) {
    const body = bodyAt ? hazardX + bodyAt(hazardPose(hazard, state.tick).turn) : 0;
    const jump = !hasJumped && (body - player.x) * heading <= jumpGap!;
    hasJumped ||= jump;
    events.push(...run({ ...ahead, jump }, 1));
  }
  return !events.some(({ type }) => type === 'stun' || type === 'caught') && (player.x - hazardX) * heading > reach;
}

describe.each(DIFFICULTIES)('a person who only moves once the danger is seen to stop, on %s', (difficulty) => {
  const slowest = Math.round(REACTION[difficulty] * TICK_RATE);

  it('always walks past Balbina from the edge of her circle', () => {
    for (const half of [0, 1] as const) {
      for (const heading of HEADINGS) {
        for (const start of [0, 0.15, 0.3]) {
          for (let reaction = 0; reaction <= slowest; reaction++) {
            const isPast = crosses(whenItCalmsDown('dance', half, difficulty), reaction, heading, start, null);
            expect(isPast, `half ${half}, heading ${heading}, from ${start}, after ${reaction} ticks`).toBe(true);
          }
        }
      }
    }
  });

  it.each(JUMP_GAPS)('jumps over the velvet crabs from %s away, whichever way they walk', (jumpGap) => {
    const tries = ([0, 1] as const).flatMap((half) =>
      HEADINGS.flatMap((heading) =>
        [0.1, 0.4, 0.7, 1, 1.3].map((start) =>
          crosses(whenItCalmsDown('patrol', half, difficulty), slowest, heading, start, jumpGap),
        ),
      ),
    );
    expect(tries.filter(Boolean).length / tries.length).toBeGreaterThanOrEqual(FEWEST_CROSSED[difficulty]);
  });
});
