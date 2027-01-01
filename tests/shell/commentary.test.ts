import { describe, expect, it } from 'vitest';
import { Commentary } from '../../src/shell/Commentary';
import { groundAhead, hazardsAround } from '../../src/shell/neighbourhood';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { neighbour, SIDES } from '../../src/sim/maze/grid';
import { centreX, centreZ } from '../../src/sim/space';
import { GULLS, MATCH } from '../../src/sim/tuning';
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

  it('explains how to ride each slide, and that only the one of the park has a brake', () => {
    const level = generateLevel('hard', 5, 0, 'redes');
    const details = (['park', 'water'] as const).map((kind) => commentary.slideHelp(level.slides.findIndex((slide) => slide.kind === kind), level).detail);
    for (const detail of details) expect(detail).toMatch(/^(← →|↑ ↓) /);
    expect(details[0]).toMatch(/Podes saltar\. En contra: frear\.$/);
    expect(details[1]).toMatch(/Podes saltar\.$/);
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
    ['gl', 'Quedou comendo!', 'Sentou a quentar as mans!', 'Foise contento!'],
    ['es', '¡Se ha quedado comiendo!', '¡Se ha sentado a calentarse las manos!', '¡Se ha ido contento!'],
    ['en', 'He stays there, eating!', 'He sits down to warm his hands!', 'Off it goes, happy!'],
  ] as const)('tells in %s that don Evaristo stays eating and the stone warrior sits down, and only the others leave', (language, stays, sits, leaves) => {
    const told = (map: MapId, chaser: Level['chaser']): string | undefined => {
      const level = { ...levelWith(map, 'percebes'), chaser };
      return new Commentary(language, () => 'Suso').read({ type: 'chaserDefeated', player: 0 }, createMatch(level, { players: 1 }), level)?.text;
    };
    expect([told('redes', 'xabaril'), told('redes', 'cans'), told('castros', 'xabaril'), told('castros', 'cans'), told('porto', 'xabaril'), told('porto', 'cans')]).toEqual([stays, leaves, sits, leaves, leaves, leaves]);
  });

  it('says what the guise of the pack asks for when you shout at it, and still «Pasa, can!» to the dogs', () => {
    const texts = (['santiago', 'porto', 'vigo'] as const).map((map) => {
      const level = { ...levelWith(map, 'chelo'), chaser: 'cans' as const };
      return commentary.read({ type: 'shout', player: 0, count: 1 }, createMatch(level, { players: 1 }), level)?.text;
    });
    expect(texts).toEqual(['Outro día!', 'Pasa, can!', 'Pasa, can!']);
    expect(commentary.hint('tuna')?.text).toBe('Bérralles: Outro día!');
    expect(commentary.hint('cans')?.text).toBe('Bérralles: Pasa, can!');
  });

  it.each([['dogSits', 'Cantádelle a outro!', 'Bo can!'], ['chaserDefeated', 'Merendan eles!', 'Foise contento!']] as const)('never takes the minstrels for dogs when they get %s', (type, toMinstrels, toDogs) => {
    const texts = (['santiago', 'porto'] as const).map((map) => {
      const level = { ...levelWith(map, 'chelo'), chaser: 'cans' as const };
      return commentary.read({ type, player: 0 }, createMatch(level, { players: 1 }), level)?.text;
    });
    expect(texts).toEqual([toMinstrels, toDogs]);
  });

  it.each([['gl', 'Soltáronte!', 'Soltoute!'], ['es', '¡Te han soltado!', '¡Te ha soltado!'], ['en', 'They let go!', 'It let go!']] as const)('speaks in %s of several minstrels and of one dog when they let go', (language, minstrels, dog) => {
    const texts = (['santiago', 'porto'] as const).map((map) => {
      const level = { ...levelWith(map, 'chelo'), chaser: 'cans' as const };
      return new Commentary(language, () => 'Suso').read({ type: 'letGo', player: 0 }, createMatch(level, { players: 1 }), level)?.text;
    });
    expect(texts).toEqual([minstrels, dog]);
  });

  it.each([['gl', 'Quedou en ovella!'], ['es', '¡Se ha quedado en oveja!'], ['en', 'Clipped down to a sheep!']] as const)('tells in %s what becomes of the hedgeosaur of Vigo', (language, beaten) => {
    const level = { ...levelWith('vigo', 'percebes'), chaser: 'xabaril' as const };
    expect(new Commentary(language, () => 'Suso').read({ type: 'chaserDefeated', player: 0 }, createMatch(level, { players: 1 }), level)?.text).toBe(beaten);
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
    ['chestnut', 'Vén unha castaña: aparta!'],
    ['loaf', 'Vén un bolo: aparta!'],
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

  it.each([
    ['vieira', 'Suso · Cuncha de vieira'],
    ['tinta', 'Tinta de lura'],
    ['polbo', 'Suso · Polbo á feira'],
    ['chestnut', 'Suso · Castaña quente'],
    ['loaf', 'Suso · Bolo quente'],
  ] as const)('tells whoever throws it that it has hit, without covering a danger: %s', (trick, detail) => {
    expect(read({ type: 'trick', player: 1, trick, by: 0 })).toEqual({ text: 'Acertaches!', detail, tone: 'good', yieldsToAlerts: true });
    expect(read({ type: 'trick', player: 1, trick, by: 2 })).toBeNull();
  });

  it('tells what the blue flame has stopped, in the place of the warning of that same trick', () => {
    expect(read({ type: 'flameGuards', player: 0, trick: 'tinta', by: 1 })).toEqual({ text: 'A queimada protexeute!', detail: 'Tinta de lura', tone: 'good', yieldsToAlerts: true, settles: 'Vén a tinta!' });
    expect(read({ type: 'flameGuards', player: 1, trick: 'tinta', by: 0 })).toBeNull();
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

describe('what is said about the ground', () => {
  const redes = generateLevel('normal', 5, 0, 'redes');
  const from = (cell: number): string | undefined => {
    const ground = groundAhead(redes, { x: centreX(redes.size, cell), z: centreZ(redes.size, cell) });
    return ground ? new Commentary('gl', () => '').groundHint(ground).text : undefined;
  };
  const openBeside = (cell: number): number[] => SIDES.filter((side) => (redes.passages[cell] >> side) & 1).map((side) => neighbour(redes.size, cell, side));

  it('warns above a drop, not at its foot', () => {
    for (const { from: above, to } of redes.drops) {
      expect(from(above)).toBe('Por aquí só se baixa!');
      expect(from(to)).not.toBe('Por aquí só se baixa!');
    }
  });

  it('asks to jump only the stream that has to be jumped', () => {
    for (const { cell, kind } of redes.streams) {
      const heard = openBeside(cell).map(from);
      if (kind === 'leap') expect(heard).toContain('Salta o regato!');
      else expect(heard).not.toContain('Salta o regato!');
    }
  });

  it('announces a slope to whoever has to climb it and says nothing on the level ground of Porto Marchar', () => {
    const low = Array.from(redes.open.keys()).filter((cell) => openBeside(cell).some((beside) => redes.heights[beside] > redes.heights[cell]));
    expect(low.map(from)).toContain('Costa arriba!');
    const porto = generateLevel('normal', 5);
    for (let cell = 0; cell < porto.open.length; cell++) expect(groundAhead(porto, { x: centreX(porto.size, cell), z: centreZ(porto.size, cell) })).toBeNull();
  });

  it('tells whoever ends up in the water what to do the next time', () => {
    const text = new Commentary('gl', () => '').read({ type: 'splash', player: 0, stream: 0 }, createMatch(redes, { players: 1 }), redes)?.text;
    expect(text).toBe('Salta o regato!');
  });
});
