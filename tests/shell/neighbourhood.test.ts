import { describe, expect, it } from 'vitest';
import { type Language, LANGUAGES } from '../../src/i18n/languages';
import { NEIGHBOUR_IDS, type NeighbourId } from '../../src/i18n/neighbours';
import { Commentary, type Notice } from '../../src/shell/Commentary';
import { carriedBy, hazardsAround, kindOf, meaningOfUse } from '../../src/shell/neighbourhood';
import { homesOf, mapsWithSlopes, NEIGHBOUR_GROUPS, verbsFor } from '../../src/shell/neighbours';
import { HAZARD_VARIANTS } from '../../src/sim/hazards';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { centreX, centreZ } from '../../src/sim/space';
import { MESSAGES } from '../../src/i18n/messages';
import { MEANINGS } from '../../src/ui/useMeanings';
import { bodyAt, trickArena } from '../support/trickArena';
import type { Hazard, Level, MapId, MatchState, PlayerState, SimEvent } from '../../src/sim/types';

const base = generateLevel('normal', 3);

function meeting(hazard: object, player: object = {}, extra: object = {}): { level: Level; state: MatchState; player: PlayerState } {
  const level = { ...base, hazards: [{ ...base.hazards[0], ...hazard } as Hazard], ...extra };
  const state = createMatch(level, { players: 2, round: 0 });
  const { cell } = level.hazards[0];
  Object.assign(state.players[0], { x: centreX(level.size, cell), z: centreZ(level.size, cell), ...player });
  return { level, state, player: state.players[0] };
}

describe('what the use button means', () => {
  it('is a gesture with empty hands and nobody around', () => {
    const { level, state, player } = meeting({ kind: 'polbo' });
    expect(meaningOfUse(level, state, player)).toBe('gesture');
  });

  it('greets Herminia every time, also when she has already been greeted', () => {
    const { level, state, player } = meeting({ kind: 'herminia' });
    expect(meaningOfUse(level, state, player)).toBe('greet');
    expect(meaningOfUse(level, state, Object.assign(player, { greeted: [0] }))).toBe('greet');
  });

  it('shouts before anything else with a dog on the trousers', () => {
    const { level, state, player } = meeting({ kind: 'herminia' }, { bittenTicks: 20, carries: 'chestnut' });
    expect(meaningOfUse(level, state, player)).toBe('shout');
  });

  it('asks Farruco to play', () => {
    const { level, state, player } = meeting({ kind: 'polbo' }, {}, { helpers: [{ kind: 'farruco', cell: base.hazards[0].cell }] });
    expect(meaningOfUse(level, state, player)).toBe('playIt');
  });

  it('asks nothing of Farruco while he rests', () => {
    const { level, state, player } = meeting({ kind: 'polbo' }, { carries: 'loaf' }, { helpers: [{ kind: 'farruco', cell: base.hazards[0].cell }] });
    Object.assign(state, { helpersReadyAt: [state.tick + 1] });
    expect(meaningOfUse(level, state, player)).toBe('gesture');
  });

  it('shouts in time at the dogs that arrive, but not at the boar', () => {
    const dogs = meeting({ kind: 'polbo' }, { carries: 'chestnut' }, { chaser: 'cans' });
    Object.assign(dogs.state.chaser, { mode: 'chasing', target: 0, x: dogs.player.x + 2, z: dogs.player.z });
    expect(meaningOfUse(dogs.level, dogs.state, dogs.player)).toBe('shout');
    expect(meaningOfUse({ ...dogs.level, chaser: 'xabaril' } as Level, dogs.state, dogs.player)).toBe('throw');
    dogs.state.chaser.x += 1;
    expect(meaningOfUse(dogs.level, dogs.state, dogs.player)).toBe('throw');
  });

  it('names what will really happen when there are tricks: the chaser at hand, then a slap, then the item', () => {
    const { level, state, placeAt } = trickArena(2);
    const [player] = state.players;
    const meaning = (): string => meaningOfUse(level, state, player);
    Object.assign(player, { carries: 'chestnut', armed: true, facingX: 1, facingZ: 0 });
    state.chaser.mode = 'defeated';
    placeAt(1, 9);
    expect(meaning()).toBe('gesture');
    player.item = 'vieira';
    expect(meaning()).toBe('vieira');
    placeAt(1, 4, 1);
    expect(meaning()).toBe('slap');
    Object.assign(state.chaser, { mode: 'chasing', x: player.x + 3, z: player.z });
    expect(meaning()).toBe('throw');
    state.chaser.mode = 'defeated';
    placeAt(1, 9);
    state.tricks!.bodies = [{ ...bodyAt(0, 0), trick: 'vieira', by: 0 }];
    expect(meaning()).toBe('itemWaits');
  });

  it('says why the item does not go now, and to wait only when waiting is of any use', () => {
    const { level, state, placeAt } = trickArena(2);
    const [player, rival] = state.players;
    const labelsOf = (): string[] => LANGUAGES.map((language) => MESSAGES[language][MEANINGS[meaningOfUse(level, state, player)].label]);
    state.tricks!.baskets = [];
    Object.assign(player, { facingX: 1, facingZ: 0, item: 'polbo' });
    placeAt(1, 1);
    expect(labelsOf()).toEqual(['Ninguén a tiro', 'Nadie a tiro', 'No one near']);
    rival.mode = 'out';
    expect(labelsOf()).toEqual(['Sen rivais', 'Sin rivales', 'Nobody left']);
    player.item = 'tinta';
    expect(labelsOf()).toEqual(['Sen rivais', 'Sin rivales', 'Nobody left']);
    rival.mode = 'running';
    state.tricks!.farReadyAt = state.tick + 60;
    expect(labelsOf()).toEqual(['Agarda', 'Espera', 'Wait']);
    player.item = 'platano';
    placeAt(0, 9);
    expect(labelsOf()).toEqual(['Aquí non', 'Aquí no', 'Not here']);
  });

  it('throws what is in the hand', () => {
    const { level, state, player } = meeting({ kind: 'polbo' }, { carries: 'loaf' });
    expect(meaningOfUse(level, state, player)).toBe('throw');
    expect(carriedBy(player)).toBe('loaf');
  });
});

describe('neighbours around', () => {
  it('finds a moving neighbour where it is now', () => {
    const { level, state, player } = meeting({ kind: 'chelo' });
    Object.assign(state, { movers: [{ hazard: 0, x: player.x + 40, z: player.z }] });
    expect(hazardsAround(level, state, player, 10)).toEqual([]);
    expect(hazardsAround(level, state, player, 50)).toMatchObject([{ kind: 'chelo', across: 40 }]);
  });

  it('warns of nobody while a truce keeps them calm, and later with their delayed clock', () => {
    const { level, state, player } = meeting({ variant: 'spikes' });
    const { period } = HAZARD_VARIANTS[level.hazards[0].variant];
    const stageAt = (tick: number, clock: object = { delay: 0, calmUntil: 0 }): unknown => {
      Object.assign(state, { tick, hazardClocks: [clock] });
      return hazardsAround(level, state, player, 5)[0].stage;
    };
    const warning = Array.from({ length: period }, (_, tick) => tick).find((tick) => stageAt(tick) === 'warning')!;
    expect(stageAt(warning, { delay: 0, calmUntil: warning + 1 })).toBe('idle');
    expect(stageAt(warning + 37, { delay: 37, calmUntil: 0 })).toBe('warning');
  });

  it('does not count a traveller that waits at the start of its route', () => {
    const { level, state, player } = meeting({ kind: 'peliqueiro', variant: 'parade', track: [1, 2, 3], offset: 0 });
    const isAbout = (isActive: boolean, tick: number): boolean => {
      Object.assign(state, { tick, movers: [{ hazard: 0, x: player.x, z: player.z, facingX: 1, facingZ: 0, isActive }] });
      return hazardsAround(level, state, player, 10)[0].isAbout;
    };
    const { period, warnTicks } = HAZARD_VARIANTS.parade;
    expect(isAbout(false, period - warnTicks - 5)).toBe(false);
    expect(isAbout(false, period - 5)).toBe(true);
    expect(isAbout(true, 5)).toBe(true);
  });

  it('gives an empty kind to a hazard that is not there', () => {
    expect(kindOf(undefined)).toBe('');
  });
});

describe('the guide', () => {
  it('introduces every neighbour once and says what to do', () => {
    expect(NEIGHBOUR_GROUPS.flatMap(({ members }) => members).sort()).toEqual([...NEIGHBOUR_IDS].sort());
    for (const id of NEIGHBOUR_IDS) expect(verbsFor(id).length, id).toBeGreaterThan(0);
    expect(verbsFor('toString')).toEqual([]);
  });

  it('says in which maps each neighbour lives, by the look that the map gives it', () => {
    const homesAmongTheFirst = (id: NeighbourId): MapId[] => homesOf(id).filter((map) => map === 'porto' || map === 'redes');
    for (const id of ['marea', 'charcos', 'pintor', 'evaristo'] as const) expect(homesAmongTheFirst(id), id).toEqual(['redes']);
    for (const id of ['xabaril', 'percebes', 'berberechos', 'moncho'] as const) expect(homesAmongTheFirst(id), id).toEqual(['porto']);
    expect(homesAmongTheFirst('centola')).toEqual(['porto', 'redes']);
    for (const id of ['percebes', 'polbo'] as const) expect(homesOf(id), id).not.toContain('coruna');
    for (const id of ['xabaril', 'moncho'] as const) expect(homesOf(id), id).toContain('coruna');
    for (const id of ['vento', 'farol'] as const) expect(homesOf(id), id).toEqual(['coruna']);
    for (const id of ['saba', 'nasas'] as const) expect(homesOf(id), id).toEqual(['corme']);
    for (const id of ['centola', 'navallas'] as const) expect(homesOf(id), id).not.toContain('corme');
    for (const id of ['muino', 'ferreiro', 'arqueologa', 'guerreiro'] as const) expect(homesOf(id), id).toEqual(['castros']);
    for (const id of ['bola', 'luces', 'sebesaurio'] as const) expect(homesOf(id), id).toEqual(['vigo']);
    for (const id of ['percebes', 'lector', 'xabaril'] as const) expect(homesOf(id), id).not.toContain('vigo');
    for (const id of ['gargola', 'paraugas', 'guia', 'tuna'] as const) expect(homesOf(id), id).toEqual(['santiago']);
    for (const id of ['pementos', 'navallas', 'peliqueiro', 'cans'] as const) expect(homesOf(id), id).not.toContain('santiago');
    for (const id of NEIGHBOUR_IDS) expect(homesOf(id).length, id).toBeGreaterThan(0);
  });

  it('gives the neighbours that a map dresses up the same way past as the ones they stand for', () => {
    for (const [guise, kind] of [['marea', 'percebes'], ['charcos', 'berberechos'], ['pintor', 'moncho'], ['evaristo', 'xabaril'], ['muino', 'percebes'], ['ferreiro', 'pementos'], ['arqueologa', 'polbo'], ['guerreiro', 'xabaril']] as const) expect(verbsFor(guise), guise).toEqual(verbsFor(kind));
  });

  it('gives the neighbours that Corme dresses up the same way past as the ones they stand for', () => {
    for (const [guise, kind] of [['saba', 'centola'], ['nasas', 'navallas']] as const) expect(verbsFor(guise), guise).toEqual(verbsFor(kind));
  });

  it('gives the neighbours that Vigo dresses up the same way past as the ones they stand for', () => {
    for (const [guise, kind] of [['bola', 'percebes'], ['luces', 'lector'], ['sebesaurio', 'xabaril']] as const) expect(verbsFor(guise), guise).toEqual(verbsFor(kind));
  });

  it('gives the neighbours that Santiago dresses up the same way past as the ones they stand for', () => {
    for (const [guise, kind] of [['gargola', 'pementos'], ['paraugas', 'navallas'], ['guia', 'peliqueiro'], ['tuna', 'cans']] as const) expect(verbsFor(guise), guise).toEqual(verbsFor(kind));
  });

  it('tells to wait for the wave, which cannot be jumped or dodged', () => {
    expect(verbsFor('percebes')).toEqual(['wait']);
  });
});

describe('Commentary', () => {
  const advice = [{ points: 0, isSure: true }, { points: 3, isSure: false }];
  const notices = (events: readonly SimEvent[], hazard: object = { kind: 'polbo' }, language: Language = 'gl'): (Notice | null)[] => {
    const { level, state } = meeting(hazard, {}, { chaser: 'cans', advice });
    const commentary = new Commentary(language, () => 'Suso');
    return events.map((event) => commentary.read(event, state, level));
  };
  const read = (event: SimEvent, hazard?: object): string | undefined => notices([event], hazard)[0]?.text;

  it('says in the words of each neighbour what has happened', () => {
    const texts = ['polbo', 'fuco', 'lector'].map((kind) => read({ type: 'stun', player: 0, hazard: 0 }, { kind }));
    expect(new Set(texts).size).toBe(3);
  });

  it.each(LANGUAGES)('reads every shout in Galician, also the one before the bite, in %s', (language) => {
    for (const count of [0, 1, 2, 3]) expect(notices([{ type: 'shout', player: 0, count }], undefined, language)[0]?.text).toBe('Pasa, can!');
  });

  it('leaves the shout to its bubble and only tells what it achieved', () => {
    const [shout, freed] = notices([{ type: 'shout', player: 0, count: 3 }, { type: 'letGo', player: 0 }]);
    expect(shout).toMatchObject({ text: 'Pasa, can!', isInBubble: true });
    expect(freed).toEqual({ text: 'Soltoute!', tone: 'good' });
    expect(JSON.stringify(notices([{ type: 'dogSits', player: 0 }]))).not.toContain('Pasa, can!');
  });

  it('tells the sure advice of Quico from the doubtful one, and where he points', () => {
    const [sure, doubtful, unknown] = notices([0, 1, 9].map((index) => ({ type: 'advice', player: 0, advice: index })));
    expect(sure).toMatchObject({ text: 'Por aí! Seguro!', detail: 'Quico o Sabido →', isInBubble: true });
    expect(doubtful).toMatchObject({ text: 'Eu… diría que por aí', detail: 'Quico o Sabido ↑' });
    expect(unknown).toBeNull();
  });

  it('leaves to Herminia her own words', () => {
    const herminia = { kind: 'herminia' };
    expect(notices([{ type: 'greet', player: 0, hazard: 0 }], herminia)[0]).toMatchObject({ text: 'Vaite, vaite, que tes présa.', isInBubble: true });
    expect(notices([{ type: 'caught', player: 0, hazard: 0 }], herminia)[0]?.isInBubble).toBe(true);
    expect(notices([{ type: 'caught', player: 0, hazard: 0 }], { kind: 'polbo' })[0]?.isInBubble).toBe(false);
  });

  it('lets Chelo tell that somebody is nearly out when she is around', () => {
    const commentary = new Commentary('gl', () => 'Suso');
    expect(commentary.rivalNear(meeting({ kind: 'chelo' }).level)).toMatchObject({ text: 'Hai un case fóra! E sen mercar nada!', detail: 'Chelo e a súa furgoneta' });
    expect(commentary.rivalNear(meeting({ kind: 'polbo' }).level).text).toBe('Alguén está preto da saída');
  });

  it('keeps quiet about the setbacks of the rivals', () => {
    expect(read({ type: 'stun', player: 1, hazard: 0 })).toBeUndefined();
  });

  it('announces the first rival that gets out and the time left', () => {
    expect(read({ type: 'finish', player: 1, exit: 0 })).toMatch(/^Suso saíu! Quedan \d+ s$/);
  });
});

it('says in which places there are slopes, only where the rules ask for them', () => {
  expect(mapsWithSlopes()).toEqual(expect.arrayContaining(['coruna', 'corme', 'redes']));
  expect(mapsWithSlopes()).not.toContain('porto');
});
