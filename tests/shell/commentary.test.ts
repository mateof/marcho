import { describe, expect, it } from 'vitest';
import { Commentary } from '../../src/shell/Commentary';
import { hazardsAround } from '../../src/shell/neighbourhood';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { centreX, centreZ } from '../../src/sim/space';
import type { Hazard, HazardKind, Level, MapId } from '../../src/sim/types';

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
