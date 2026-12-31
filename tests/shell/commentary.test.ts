import { describe, expect, it } from 'vitest';
import { Commentary } from '../../src/shell/Commentary';
import { hazardsAround } from '../../src/shell/neighbourhood';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { centreX, centreZ } from '../../src/sim/space';
import { GULLS, MATCH } from '../../src/sim/tuning';
import type { ChaserState, Hazard, HazardKind, Level, MapId, PlayerState } from '../../src/sim/types';

const levelWith = (map: MapId, kind: HazardKind): Level => {
  const level = generateLevel('normal', 5, 0, map);
  return { ...level, chaser: 'xabaril', hazards: [{ ...level.hazards[0], kind, track: [] } as Hazard] };
};

const seenBy = (level: Level): string[] => {
  const state = createMatch(level, { players: 1 });
  const { cell } = level.hazards[0];
  Object.assign(state.players[0], { x: centreX(level.size, cell), z: centreZ(level.size, cell) });
  return hazardsAround(level, state, state.players[0], 4).map(({ kind }) => kind);
};

describe('what the race says about each neighbour', () => {
  const commentary = new Commentary('gl', () => 'Suso');

  it.each([
    ['percebes', 'marea', 'Sobe a auga, aparta!'],
    ['berberechos', 'charcos', 'Salta sen parar!'],
    ['moncho', 'pintor', 'Ollo á escada!'],
  ] as const)('warns about the %s of Redes as %s', (kind, shown, hint) => {
    expect(seenBy(levelWith('redes', kind))).toEqual([shown]);
    expect(seenBy(levelWith('porto', kind))).toEqual([kind]);
    expect(commentary.hint(shown)?.text).toBe(hint);
  });

  it('blames the tide in Redes and the wave in Porto Marchar', () => {
    const event = { type: 'stun', player: 0, hazard: 0 } as const;
    const texts = (['redes', 'porto'] as const).map((map) => {
      const level = levelWith(map, 'percebes');
      return commentary.read(event, createMatch(level, { players: 1 }), level)?.text;
    });
    expect(texts).toEqual(['Levoute a marea!', 'Levoute a onda!']);
  });

  it('announces don Evaristo in Redes where Porto Marchar has the boar', () => {
    const names = (['redes', 'porto'] as const).map((map) => {
      const level = levelWith(map, 'percebes');
      return commentary.read({ type: 'chaserWakes', player: 0 }, createMatch(level, { players: 1 }), level)?.detail;
    });
    expect(names).toEqual(['Don Evaristo', 'O xabaril turista']);
  });

  it.each([
    ['gl', 'Quedou comendo!', 'Foise contento!'],
    ['es', '¡Se ha quedado comiendo!', '¡Se ha ido contento!'],
    ['en', 'He stays there, eating!', 'Off it goes, happy!'],
  ] as const)('tells in %s that don Evaristo stays eating, and only the others leave', (language, stays, leaves) => {
    const told = (map: MapId, chaser: Level['chaser']): string | undefined => {
      const level = { ...levelWith(map, 'percebes'), chaser };
      return new Commentary(language, () => 'Suso').read({ type: 'chaserDefeated', player: 0 }, createMatch(level, { players: 1 }), level)?.text;
    };
    expect([told('redes', 'xabaril'), told('redes', 'cans'), told('porto', 'xabaril'), told('porto', 'cans')]).toEqual([stays, leaves, leaves, leaves]);
  });
});

const level = generateLevel('normal', 3);

function missedBy(gap: number, player: Partial<PlayerState> = {}, chaser: Partial<ChaserState> = {}): string | undefined {
  const state = createMatch(level, { players: 2, round: 0 });
  const [me] = state.players;
  Object.assign(me, { mode: 'running', ...player });
  Object.assign(state.chaser, chaser);
  Object.assign(state.gulls[0], { x: me.x + gap, z: me.z });
  return new Commentary('gl', () => '').read({ type: 'gullMisses', player: 0 }, state, level)?.text;
}

describe('the relief after a gull misses', () => {
  it('is only for what falls less than two radii away', () => {
    expect(missedBy(GULLS.radius * 1.9)).toBe('Por un pelo!');
    expect(missedBy(GULLS.radius * 2.1)).toBeUndefined();
  });

  it.each(['stunned', 'reeled', 'out'] as const)('is not for a player who is %s', (mode) => {
    expect(missedBy(GULLS.radius, { mode })).toBeUndefined();
  });

  it.each(['warning', 'chasing', 'biting'] as const)('is not for a player with the chaser %s, but it is when it goes for another', (mode) => {
    expect(missedBy(GULLS.radius, {}, { mode, target: 0 })).toBeUndefined();
    expect(missedBy(GULLS.radius, {}, { mode, target: 1 })).toBe('Por un pelo!');
  });
});

describe('the last call', () => {
  const told = (player: number, courtesyTicks: number, modes: readonly PlayerState['mode'][], tick = 3000): string | undefined => {
    const state = createMatch(level, { players: modes.length, courtesyTicks });
    Object.assign(state, { tick, endsAt: Math.min(MATCH.limitTicks, tick + courtesyTicks) });
    modes.forEach((mode, seat) => {
      state.players[seat].mode = mode;
    });
    const notice = new Commentary('gl', () => 'Suso').read({ type: 'finish', player, exit: 0 }, state, level);
    return notice ? [notice.text, notice.detail].filter(Boolean).join(' ') : undefined;
  };

  it('tells the time that was chosen, or what is left of the race when it is less', () => {
    expect(told(1, 1800, ['running', 'out'])).toBe('Suso saíu! Quedan 30 s');
    expect(told(1, 3600, ['running', 'out'])).toBe('Suso saíu! Quedan 60 s');
    expect(told(1, 3600, ['running', 'out'], MATCH.limitTicks - 300)).toBe('Suso saíu! Quedan 5 s');
  });

  it('also tells it to the player who is out first, unless there is nobody left', () => {
    expect(told(0, 1800, ['out', 'running'])).toBe('Saíches! Os demais teñen 30 segundos');
    expect(told(0, 1800, ['out'])).toBeUndefined();
  });
});
