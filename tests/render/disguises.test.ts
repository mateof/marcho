import { DataTexture, Mesh } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MatchRun } from '../../src/game/MatchRun';
import type { BubbleId } from '../../src/i18n/bubbles';
import { placeOf } from '../../src/render/actors/Players';
import { PaintTracks } from '../../src/render/effects/PaintTracks';
import { Rain } from '../../src/render/effects/Rain';
import { Cloakroom } from '../../src/render/hazards/Cloakroom';
import { DECALS } from '../../src/render/maze/Decals';
import { WorldView } from '../../src/render/WorldView';
import { HAZARD_VARIANTS, type HazardVariantId } from '../../src/sim/hazards';
import { generateLevel } from '../../src/sim/maze/generate';
import { centreX, centreZ } from '../../src/sim/space';
import { NO_TRICKS } from '../../src/sim/tricks';
import type { ChaserKind, HazardKind, Level, MapId } from '../../src/sim/types';
import { stubCanvas } from '../support/blankCanvas';

beforeEach(stubCanvas);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

interface Stage {
  world: WorldView;
  run: MatchRun;
  said: BubbleId[];
  watch(frames?: number): void;
}

function stageOf(map: MapId, kind: HazardKind, variant: HazardVariantId, chaser: ChaserKind = 'xabaril'): Stage {
  const base = generateLevel('normal', 5, 0, map);
  const level: Level = { ...base, chaser, helpers: [], hazards: [{ ...base.hazards[0], kind, variant, track: [], offset: 0 }] };
  const said: BubbleId[] = [];
  const steps = WorldView.assemble({
    level,
    entrants: [{ role: 'maruxa' }],
    atlas: new DataTexture(),
    speech: (id) => {
      said.push(id);
      return id;
    },
  });
  let step = steps.next();
  while (!step.done) step = steps.next();
  const world = step.value;
  const run = new MatchRun(level, { map, difficulty: 'normal', seed: 5, round: 0, rules: NO_TRICKS, seats: [{ character: 'maruxa', skill: null }] });
  const { cell } = level.hazards[0];
  Object.assign(run.state.players[0], { x: centreX(level.size, cell), z: centreZ(level.size, cell) });
  run.state.tick = 1;
  const watch = (frames = 1): void => {
    for (let frame = 0; frame < frames; frame++) world.update({ ...run.snapshot(), tick: run.state.tick, places: run.state.players.map(placeOf) }, 1 / 30);
  };
  watch(10);
  return { world, run, said, watch };
}

it.each([
  ['redes', 'percebes', 'wave', 'marea'],
  ['redes', 'berberechos', 'sinking', 'charcos'],
  ['redes', 'moncho', 'barLow', 'pintor'],
  ['coruna', 'percebes', 'wave', 'vento'],
  ['coruna', 'polbo', 'gaze', 'farol'],
  ['corme', 'centola', 'gate', 'saba'],
  ['corme', 'navallas', 'spikes', 'nasas'],
  ['castros', 'percebes', 'wave', 'muino'],
  ['castros', 'polbo', 'gaze', 'arqueologa'],
  ['castros', 'pementos', 'fire', 'ferreiro'],
  ['vigo', 'percebes', 'wave', 'bola'],
  ['vigo', 'lector', 'laserLow', 'luces'],
  ['santiago', 'pementos', 'fire', 'gargola'],
  ['santiago', 'navallas', 'spikes', 'paraugas'],
  ['santiago', 'peliqueiro', 'parade', 'guia'],
  ['porto', 'percebes', 'wave', 'percebes'],
  ['porto', 'berberechos', 'sinking', 'berberechos'],
  ['porto', 'moncho', 'barLow', 'moncho'],
] as const)('draws in %s the %s of the rules (%s) as %s', (map, kind, variant, model) => {
  const [single, flock] = [vi.spyOn(Cloakroom.prototype, 'single'), vi.spyOn(Cloakroom.prototype, 'flock')];
  const { world } = stageOf(map, kind, variant);
  const drawn = [...single.mock.calls, ...flock.mock.calls].map(([role]) => role);
  expect(drawn).toContain(model);
  if (model !== kind) expect(drawn).not.toContain(kind);
  world.dispose();
});

it.each([['coruna', 'refacho'], ['castros', 'moa'], ['vigo', 'boladenadal'], ['redes', 'onda'], ['porto', 'onda']] as const)('rolls along the corridor of %s the model of %s', (map, model) => {
  const [single, flock] = [vi.spyOn(Cloakroom.prototype, 'single'), vi.spyOn(Cloakroom.prototype, 'flock')];
  const { world } = stageOf(map, 'percebes', 'wave');
  const drawn: string[] = [...single.mock.calls, ...flock.mock.calls].map(([role]) => role);
  expect(drawn.filter((role) => ['refacho', 'moa', 'boladenadal', 'onda'].includes(role))).toEqual([model]);
  world.dispose();
});

it.each([['redes', 'evaristo'], ['castros', 'guerreiro'], ['vigo', 'sebesaurio'], ['porto', 'xabaril']] as const)('sends after you in %s the model of %s', (map, model) => {
  const single = vi.spyOn(Cloakroom.prototype, 'single');
  const { world } = stageOf(map, 'polbo', 'gaze');
  expect(single.mock.calls.map(([role]) => role).filter((role) => ['evaristo', 'guerreiro', 'sebesaurio', 'xabaril'].includes(role))).toEqual([model]);
  world.dispose();
});

it.each([['redes', 'xabaril', ['havana']], ['redes', 'cans', []], ['porto', 'xabaril', []]] as const)('lets only don Evaristo talk of Havana when he sets off: %s, %s', (map, chaser, lines) => {
  const { world, run, said, watch } = stageOf(map, 'polbo', 'gaze', chaser);
  const { x, z } = run.state.players[0];
  Object.assign(run.state.chaser, { x, z });
  watch();
  world.react({ type: 'chaserWakes', player: 0 });
  expect(said.filter((id) => id === 'havana')).toEqual(lines);
  world.dispose();
});

it.each([['santiago', 'cans', ['anotherDay']], ['porto', 'cans', ['passDog']], ['redes', 'cans', ['passDog']]] as const)('makes the player of %s shout at the %s what their guise asks for', (map, chaser, lines) => {
  const { world, said, watch } = stageOf(map, 'polbo', 'gaze', chaser);
  watch();
  world.react({ type: 'shout', player: 0, count: 1 });
  expect(said.filter((id) => id === 'anotherDay' || id === 'passDog')).toEqual(lines);
  world.dispose();
});

it('sends three different minstrels after you in Santiago', () => {
  const single = vi.spyOn(Cloakroom.prototype, 'single');
  const { world } = stageOf('santiago', 'polbo', 'gaze', 'cans');
  const drawn: string[] = single.mock.calls.map(([role]) => role);
  for (const role of ['tuna', 'pandeireta', 'guitarra']) expect(drawn).toContain(role);
  for (const role of ['cans', 'faisca', 'roque']) expect(drawn).not.toContain(role);
  world.dispose();
});

it('rains over Santiago, never over the other maps', () => {
  for (const map of ['santiago', 'porto'] as const) {
    const update = vi.spyOn(Rain.prototype, 'update');
    const { world } = stageOf(map, 'polbo', 'gaze');
    expect(update.mock.contexts.length > 0, map).toBe(map === 'santiago');
    world.dispose();
    update.mockRestore();
  }
});

it('stops the rain for whoever asks for less motion', () => {
  const update = vi.spyOn(Rain.prototype, 'update');
  const { world, watch } = stageOf('santiago', 'polbo', 'gaze');
  const { mesh } = update.mock.contexts[0] as Rain;
  expect(mesh.visible).toBe(true);
  world.isReduced = true;
  watch();
  expect(mesh.visible).toBe(false);
  world.dispose();
});

it('lets the painter of Redes shout about his ladder just before he turns it', () => {
  const { world, run, said, watch } = stageOf('redes', 'moncho', 'barLow');
  expect(said).not.toContain('ladder');
  run.state.tick = HAZARD_VARIANTS.barLow.period * 2 - 10;
  watch(5);
  expect(said).toContain('ladder');
  world.dispose();
});

it.each([['redes', true], ['porto', false]] as const)('leaves footprints of paint in %s: %s', (map, isPainted) => {
  const update = vi.spyOn(PaintTracks.prototype, 'update');
  const { world, run, watch } = stageOf(map, 'berberechos', 'sinking');
  const [player] = run.state.players;
  player.sinkTicks = 5;
  for (let step = 0; step < 20; step++) {
    player.x += 0.2;
    watch();
  }
  const tracks = update.mock.contexts[0] as PaintTracks | undefined;
  expect((tracks?.mesh.count ?? 0) > 0).toBe(isPainted);
  if (tracks) expect(world.scene.children).toContain(tracks.mesh);
  world.dispose();
});

it.each([['redes', 'xabaril', 'suitcase'], ['redes', 'cans', 'paw'], ['santiago', 'cans', 'suitcase'], ['santiago', 'xabaril', 'paw'], ['castros', 'xabaril', 'shield'], ['castros', 'cans', 'paw'], ['vigo', 'xabaril', 'plantPot'], ['vigo', 'cans', 'paw'], ['porto', 'xabaril', 'paw'], ['porto', 'cans', 'paw']] as const)('marks the den in %s of the %s with a %s', (map, chaser, mark) => {
  const { world } = stageOf(map, 'polbo', 'gaze', chaser);
  const decals = world.scene.children.find((child): child is Mesh => child instanceof Mesh && child.geometry.hasAttribute('kind') && child.geometry.hasAttribute('tint'))!;
  const [spots, painted] = [decals.geometry.getAttribute('uv'), decals.geometry.getAttribute('kind')];
  const corners = Array.from({ length: spots.count }, (_, index) => index).filter((index) => spots.getX(index) === 0 && spots.getY(index) === 1);
  const kinds = corners.map((index) => DECALS[painted.getX(index)]);
  expect(kinds.filter((kind) => ['paw', 'suitcase', 'shield', 'plantPot'].includes(kind))).toEqual([mark]);
  world.dispose();
});

it.each([['coruna', 'beam', 0.5, 2], ['castros', 'beam', 0.5, 2], ['porto', 'arm', 0, 0.5]] as const)('holds on in %s to whoever it catches with its %s', (map, _, least, most) => {
  const { world, run, watch } = stageOf(map, 'polbo', 'gaze');
  const shown = (): Set<Mesh> => {
    const meshes = new Set<Mesh>();
    world.scene.traverseVisible((child) => {
      if (child instanceof Mesh) meshes.add(child);
    });
    return meshes;
  };
  const before = shown();
  const [player] = run.state.players;
  Object.assign(player, { x: player.x + 1, heldBy: 0 });
  watch();
  const ropes = [...shown()].filter((mesh) => !before.has(mesh));
  expect(ropes).toHaveLength(1);
  ropes[0].geometry.computeBoundingBox();
  const { min, max } = ropes[0].geometry.boundingBox!;
  expect(max.x - min.x).toBeGreaterThan(least);
  expect(max.x - min.x).toBeLessThan(most);
  world.dispose();
});
