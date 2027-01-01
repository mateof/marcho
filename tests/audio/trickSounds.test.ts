import { describe, expect, it } from 'vitest';
import type { Instrument } from '../../src/audio/sounds';
import { playTrick } from '../../src/audio/trickSounds';
import { ITEM_IDS, TRICK_IDS } from '../../src/sim/tricks/types';
import type { SimEvent } from '../../src/sim/types';

function scoreOf(event: SimEvent): string {
  const played: unknown[] = [];
  const instrument: Instrument = { tone: (options) => played.push(['tone', options]), hiss: (options) => played.push(['hiss', options]) };
  playTrick(event, instrument);
  return JSON.stringify(played);
}

function expectAllDifferent(scores: string[]): void {
  expect(scores).not.toContain('[]');
  expect(new Set(scores).size).toBe(scores.length);
}

describe('the sounds of the tricks', () => {
  it('are different for each item when it is used', () => {
    expectAllDifferent(ITEM_IDS.map((item) => scoreOf({ type: 'itemUsed', player: 0, item })));
  });

  it('are different for each warning, and none is missing for what can be dodged', () => {
    const warned = TRICK_IDS.filter((trick) => trick !== 'fire' && trick !== 'platano');
    expectAllDifferent(warned.map((trick) => scoreOf({ type: 'trickWarns', player: 0, trick, by: 1 })));
    expect(scoreOf({ type: 'pepperBurns', player: 0 })).not.toBe('[]');
  });

  it('are heard with everything that hits', () => {
    for (const trick of TRICK_IDS) expect(scoreOf({ type: 'trick', player: 0, trick, by: 1 }), trick).not.toBe('[]');
    expect(scoreOf({ type: 'umbrellaFlips', player: 0, trick: 'tinta' })).not.toBe('[]');
    expect(scoreOf({ type: 'cloudPasses', player: 0, from: 1 })).not.toBe('[]');
  });
});
