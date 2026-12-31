import { describe, expect, it } from 'vitest';
import { Commentary } from '../../src/shell/Commentary';
import { hazardsAround } from '../../src/shell/neighbourhood';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { centreX, centreZ } from '../../src/sim/space';
import { GULLS } from '../../src/sim/tuning';
import type { ChaserState, Hazard, HazardKind, Level, MapId, PlayerState, SimEvent } from '../../src/sim/types';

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

describe('what the race says about the tricks', () => {
  const read = (event: SimEvent, gap = 2): ReturnType<Commentary['read']> => {
    const level = generateLevel('normal', 1);
    const state = createMatch(level, { players: 2 });
    state.players[1].x = state.players[0].x + gap;
    return new Commentary('gl', () => 'Suso').read(event, state, level);
  };

  it.each([
    ['vieira', 'Vén unha vieira: salta!'],
    ['tinta', 'Vén a tinta!'],
    ['polbo', 'Vén un raxo: salta!'],
    ['orballo', 'Orballo'],
  ] as const)('warns of what is coming and from whom: %s', (trick, text) => {
    expect(read({ type: 'trickWarns', player: 0, trick, by: 1 })).toEqual({ text, detail: 'Suso', tone: 'alert' });
  });

  it.each([
    ['chestnut', 'Queima, queima!', 'Suso acertouche: Castaña quente'],
    ['fire', 'Queima, queima!', 'Suso acertouche: Lume pola boca!'],
    ['platano', 'Esvarón!', 'Suso acertouche: Pela de plátano'],
    ['polbo', 'Sacúdete!', 'Suso acertouche: Polbo á feira'],
    ['orballo', 'Tes unha nube enriba!', 'Pásalla a outro!'],
  ] as const)('says what has happened and what to do: %s', (trick, text, detail) => {
    expect(read({ type: 'trick', player: 0, trick, by: 1 })).toEqual({ text, detail, tone: 'alert' });
  });

  it('blames nobody for the skin that the player dropped', () => {
    expect(read({ type: 'trick', player: 0, trick: 'platano', by: 0 })?.detail).toBe('Pela de plátano');
  });

  it('tells the relief of the umbrella and of passing the cloud on, and the fright of getting it', () => {
    expect(read({ type: 'umbrellaFlips', player: 0, trick: 'tinta' })).toEqual({ text: 'Paraugas do revés!', tone: 'good' });
    expect(read({ type: 'cloudPasses', player: 1, from: 0 })?.tone).toBe('good');
    expect(read({ type: 'cloudPasses', player: 0, from: 1 })?.text).toBe('Tes unha nube enriba!');
  });

  it('warns of the hot pepper of a rival only if it is close', () => {
    expect(read({ type: 'pepperBurns', player: 1 })).toEqual({ text: 'Lume pola boca!', detail: 'Suso', tone: 'alert' });
    expect(read({ type: 'pepperBurns', player: 1 }, 9)).toBeNull();
  });
});
