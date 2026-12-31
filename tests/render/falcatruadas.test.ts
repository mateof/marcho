import { DataTexture, type InstancedBufferGeometry, type Mesh, type Object3D, Vector3 } from 'three';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MatchRun } from '../../src/game/MatchRun';
import { createToyMaterial } from '../../src/render/core/toyMaterial';
import { type MarkKind, MOST_MARKS } from '../../src/render/tricks/FloorMarks';
import { MOST_PROPS, MOST_TRIANGLES, type ShapeId, trickShapes } from '../../src/render/tricks/Props';
import { easedFall, TrickStage } from '../../src/render/tricks/TrickStage';
import { type Snapshot, WorldView } from '../../src/render/WorldView';
import { generateLevel } from '../../src/sim/maze/generate';
import { EFFECTS, SHELL, SLAP, WARN_TICKS } from '../../src/sim/tricks/tables';
import { type EffectId, ITEM_IDS, type ItemId, type Threat, type TrickBody, type TrickId, type Tricks } from '../../src/sim/tricks/types';
import type { MatchState } from '../../src/sim/types';
import { stubCanvas } from '../support/blankCanvas';
import { drawnMarks, drawnProps } from '../support/drawnTricks';
import { ALL_TRICKS } from '../support/trickArena';

const FRAME = 1 / 60;
const FRAMES_IN_THREE_SECONDS = 180;
const SEATS = ['maruxa', 'suso', 'pura', 'anxo'] as const;
const level = generateLevel('normal', 26, 2, 'porto');
const shapes = trickShapes();
const trianglesOf = (id: ShapeId): number => shapes.get(id)!.getAttribute('position').count / 3;
const bodyOf = (trick: TrickId, by: number, more: Partial<TrickBody> = {}): TrickBody => ({ id: by, trick, by, x: 0, z: 0, vx: 0.1, vz: 0, ticksLeft: 40, bouncesLeft: 1, warned: [], passed: [], ...more });
const threatOf = (trick: Threat['trick'], by: number, victim: number, ticksLeft = 4): Threat => ({ trick, by, victim, x: 0, z: 0, ticksLeft, isDodged: false });

describe('the falcatruadas, drawn', () => {
  let world: WorldView;
  let run: MatchRun;
  let state: MatchState;
  let plot: Tricks;
  const props = (): ShapeId[] => drawnProps(world['tricks']).map(({ id }) => id);
  const marks = (): MarkKind[] => drawnMarks(world['tricks']).map(({ kind }) => kind);
  const show = (frames = 1, delta = FRAME): Snapshot => {
    const seen = run.snapshot();
    for (let frame = 0; frame < frames; frame++) world.update({ ...seen, bodies: plot.bodies }, delta);
    return seen;
  };
  const setEffect = (index: number, effect: EffectId, share = 0.5): void => {
    state.players[index].effects[effect] = Math.ceil(EFFECTS[effect].ticks * share);
  };

  beforeAll(() => {
    stubCanvas();
    const steps = WorldView.assemble({ level, entrants: SEATS.map((role) => ({ role })), atlas: new DataTexture(), speech: () => 'Ola' });
    let step = steps.next();
    while (!step.done) step = steps.next();
    world = step.value;
    vi.spyOn(world.vision, 'sees').mockReturnValue(true);
  });

  beforeEach(() => {
    run = new MatchRun(level, { map: 'porto', difficulty: 'normal', seed: 26, round: 2, rules: ALL_TRICKS, seats: SEATS.map((character) => ({ character, skill: 'easy' })) });
    run.skipOverview();
    state = run.state;
    state.tick = 700;
    state.players.forEach((player, index) => Object.assign(player, { x: [-9, -6, -3, 0][index], z: 0, facingX: 0, facingZ: 1 }));
    plot = state.tricks!;
    world.isReduced = false;
    world['tricks']['guests'].forEach((guest) => Object.assign(guest, { flame: 0, umbrella: null, gripper: null, bow: 0 }));
    show(30);
  });

  afterAll(() => {
    world.dispose();
    vi.unstubAllGlobals();
  });

  it.each(ITEM_IDS)('shows the %s over whoever has it, and nothing once it is used', (item: ItemId) => {
    state.players[2].item = item;
    show();
    expect(props().filter((id) => id === item)).toHaveLength(1);
    state.players[2].item = null;
    show();
    expect(props()).not.toContain(item);
  });

  it('has a shape of its own for every item', () => {
    const outlines = ITEM_IDS.map((id) => {
      const { min, max } = (shapes.get(id)!.computeBoundingBox(), shapes.get(id)!.boundingBox!);
      return [trianglesOf(id), ...max.clone().sub(min).toArray()].map((side) => side.toFixed(2)).join();
    });
    expect(new Set(outlines).size).toBe(ITEM_IDS.length);
  });

  const EFFECT_LOOKS: [EffectId, ShapeId[], MarkKind[]][] = [
    ['flame', ['pot', 'ladle', 'flame', 'flame', 'flame'], ['flames']],
    ['umbrella', ['umbrella'], []],
    ['garlic', ['collar'], ['smell']],
    ['herbs', ['dot', 'dot'], ['trail']],
    ['pepper', [], ['trail']],
    ['scalded', ['chestnut'], []],
    ['inked', ['dot', 'dot', 'dot'], []],
    ['gripped', ['coil', 'toothpick'], []],
    ['wet', ['dot', 'dot', 'dot', 'dot'], []],
  ];
  it.each(EFFECT_LOOKS)('dresses whoever has the effect %s, and undresses them when it ends', (effect, wanted, wantedMarks) => {
    const [plainProps, plainMarks] = [props(), marks()];
    setEffect(1, effect);
    show(12);
    expect(props().slice(0, wanted.length)).toEqual(wanted);
    expect(props()).toHaveLength(plainProps.length + wanted.length);
    expect(marks().slice(0, wantedMarks.length)).toEqual(wantedMarks);
    state.players[1].effects[effect] = 0;
    show(12);
    expect([props(), marks()]).toEqual([plainProps, plainMarks]);
  });

  it.each([
    ['chestnut', 'chestnut', 'target'],
    ['loaf', 'loaf', 'target'],
    ['fire', 'dot', null],
    ['orballo', 'orballo', 'shadow'],
    ['tinta', 'tinta', null],
    ['polbo', 'polbo', 'raxo'],
  ] as const)('warns of the %s before it lands', (trick, shape, mark) => {
    plot.threats = [threatOf(trick, 1, 0)];
    show();
    expect(props()).toContain(shape);
    if (mark) expect(marks()).toContain(mark);
    plot.threats = [];
  });

  it('keeps the ring of a throw under the thing thrown, closing in on it as it comes', () => {
    const shares = [30, 20, 10, 0].map((ticksLeft) => {
      plot.threats = [threatOf('chestnut', 1, 0, ticksLeft)];
      show();
      return drawnMarks(world['tricks']).find(({ kind }) => kind === 'target')!.share;
    });
    expect(shares).toEqual([...shares].sort((one, other) => one - other));
    expect(shares.at(-1)).toBe(1);
  });

  it('never paints the ring of a throw in the colour of a rival, and draws it over the own mark and everything on the floor', () => {
    const { mesh } = world['tricks']['marks'];
    const tint = mesh.geometry.getAttribute('tint');
    const { x, z } = run.snapshot().places[0];
    plot.puddles = [{ x, z, ticksLeft: 200 }];
    plot.bodies = [bodyOf('platano', 2, { x, z })];
    const tints = [1, 2, 3].map((by) => {
      plot.threats = [threatOf('chestnut', by, 0, 10)];
      show();
      const ring = marks().indexOf('target');
      expect(ring).toBeGreaterThan(Math.max(...(['puddle', 'owner', 'own'] as const).map((kind) => marks().lastIndexOf(kind))));
      return [tint.getX(ring), tint.getY(ring), tint.getZ(ring)];
    });
    expect(tints).toEqual([tints[0], tints[0], tints[0]]);
    plot.threats = [];
  });

  it.each(['puddle', 'peel', 'rival'] as const)('repeats the own mark over a %s that would cover it, and only then', (cover) => {
    const places = [-9, -6, -3, 0].map((x) => ({ x, z: 0, height: 0 }));
    const [{ x, z }] = places;
    const showThere = (): void => world.update({ ...run.snapshot(), places, bodies: plot.bodies }, FRAME);
    showThere();
    expect(marks()).not.toContain('own');
    if (cover === 'puddle') plot.puddles = [{ x, z, ticksLeft: 200 }];
    if (cover === 'peel') plot.bodies = [bodyOf('platano', 1, { x, z })];
    if (cover === 'rival') places[1].x = x + 0.6;
    showThere();
    expect(marks().filter((kind) => kind === 'own')).toHaveLength(1);
    expect(marks().indexOf('own')).toBeGreaterThan(Math.max(marks().lastIndexOf('puddle'), marks().lastIndexOf('owner')));
    state.players[0].mode = 'out';
    showThere();
    expect(marks()).not.toContain('own');
  });

  it('hangs the cloud and the umbrella higher over the own player than over a rival, to leave them in sight', () => {
    const heightOver = (holder: number, id: ShapeId): number => {
      plot.cloud = { by: 3 - holder, holder, from: null, staysUntil: 0, ticksLeft: 200 };
      setEffect(holder, 'umbrella');
      const { places } = show(200);
      const { at } = drawnProps(world['tricks']).find((prop) => prop.id === id)!;
      state.players[holder].effects.umbrella = 0;
      return at.y - world['tricks']['groundAt'](places[holder].x, places[holder].z);
    };
    for (const id of ['orballo', 'umbrella'] as const) expect(heightOver(0, id), id).toBeGreaterThan(heightOver(1, id) + 0.15);
    plot.cloud = null;
  });

  it('reaches out with the arm of the octopus in six pieces, closer to the victim each time', () => {
    const { places } = run.snapshot();
    const lefts = [12, 6, 0].map((ticksLeft) => {
      plot.threats = [threatOf('polbo', 1, 0, ticksLeft)];
      show();
      const arm = drawnProps(world['tricks']).filter(({ id }) => id === 'raxo' || id === 'raxoTip');
      expect(arm).toHaveLength(6);
      return Math.hypot(arm[5].at.x - places[0].x, arm[5].at.z - places[0].z);
    });
    expect(lefts).toEqual([...lefts].sort((one, other) => other - one));
    plot.threats = [];
  });

  it('leaves the arm short of whoever has jumped in time', () => {
    const [held, dodged] = [false, true].map((isDodged) => {
      plot.threats = [{ ...threatOf('polbo', 1, 0, 0), isDodged }];
      const { places } = show();
      const { at } = drawnProps(world['tricks']).find(({ id }) => id === 'raxoTip')!;
      return { gap: Math.hypot(at.x - places[0].x, at.z - places[0].z), height: at.y };
    });
    expect(dodged.gap).toBeGreaterThan(held.gap * 2);
    expect(dodged.height).toBeLessThan(held.height);
    plot.threats = [];
  });

  it('leaves the face red and smoking, without any chestnut, on whoever is burnt by the pepper of another', () => {
    world.react({ type: 'trick', player: 1, trick: 'fire', by: 2 });
    setEffect(1, 'scalded');
    show(12);
    expect(props().slice(0, 4)).toEqual(['dot', 'dot', 'dot', 'dot']);
    expect(props()).not.toContain('chestnut');
    world.react({ type: 'trick', player: 1, trick: 'chestnut', by: 2 });
  });

  it('rains on who has the cloud, with its puddles on the floor', () => {
    plot.cloud = { by: 1, holder: 2, from: null, staysUntil: 0, ticksLeft: 200 };
    plot.puddles = [{ x: 1, z: 0, ticksLeft: 100 }, { x: 2, z: 0, ticksLeft: 50 }];
    const { places } = show();
    const cloud = drawnProps(world['tricks']).find(({ id }) => id === 'orballo')!;
    expect(Math.hypot(cloud.at.x - places[2].x, cloud.at.z - places[2].z)).toBeLessThan(0.01);
    expect([props().filter((id) => id === 'drop').length, marks().filter((kind) => kind === 'puddle').length]).toEqual([6, 2]);
    plot.cloud = null;
    plot.puddles = [];
  });

  it('spins the scallop in the hand before it rolls, and says whose the skins and the scallops are', () => {
    plot.bodies = [bodyOf('vieira', 1, { ticksLeft: SHELL.ticks + 10 })];
    show();
    expect(drawnProps(world['tricks']).find(({ id }) => id === 'vieira')!.at.y).toBeGreaterThan(2);
    expect(marks()).not.toContain('owner');
    plot.bodies = [bodyOf('vieira', 1), bodyOf('platano', 3)];
    show();
    expect(drawnProps(world['tricks']).find(({ id }) => id === 'vieira')!.at.y).toBeLessThan(1);
    expect(drawnMarks(world['tricks']).filter(({ kind }) => kind === 'owner').map(({ share }) => share)).toEqual([1, 3]);
  });

  it('brings a scallop down a drop little by little, and never under the ground', () => {
    let fall = easedFall(undefined, 0, 1.6, FRAME);
    const heights = [fall.height];
    while (fall.height > 0) {
      fall = easedFall(fall.height, fall.speed, 0, FRAME);
      heights.push(fall.height);
    }
    const steps = heights.slice(1).map((height, index) => heights[index] - height);
    expect(heights.length).toBeGreaterThan(15);
    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(Math.max(...steps)).toBeLessThan(0.17);
    expect(easedFall(1, 0, 0.92, FRAME)).toEqual({ height: 0.92, speed: 0 });
    expect(easedFall(0.2, 3, 0.5, FRAME)).toEqual({ height: 0.5, speed: 0 });
  });

  it('raises an open hand to slap, and the hat of the victim flies and comes back', () => {
    plot.slaps = [{ by: 1, victim: 0, ticksLeft: 2 }];
    show(10);
    expect(props()).toEqual(expect.arrayContaining(['hand', 'sleeve']));
    plot.slaps = [];
    const { model, antics } = world['players']['actors'][0];
    const hat = model.bones.get('hat')!;
    const resting = hat.position.y;
    const lifts = [1, 0.75, 0.5, 0.3, 0.1].map((share) => {
      setEffect(0, 'slapped', share);
      show();
      return antics.hat().lift;
    });
    expect(Math.max(...lifts)).toBeGreaterThan(0.6);
    expect(lifts.at(-1)).toBe(0);
    expect(hat.position.y).toBeCloseTo(resting);
  });

  it('blows the umbrella away when it takes a trick', () => {
    setEffect(0, 'umbrella');
    show(12);
    world['tricks'].react({ type: 'umbrellaFlips', player: 0, trick: 'vieira' }, run.snapshot());
    state.players[0].effects.umbrella = 0;
    show();
    expect(props()).toContain('umbrella');
    show(70);
    expect(props()).not.toContain('umbrella');
  });

  it('opens the basket of the player only, and leaves it open', () => {
    const cloth = (): number => drawnProps(world['tricks']).find(({ id }) => id === 'cloth')!.at.y;
    const closed = cloth();
    state.tricks!.baskets[0].openedBy.push(1);
    show();
    expect(cloth()).toBeCloseTo(closed);
    state.tricks!.baskets[0].openedBy.push(0);
    world['tricks'].react({ type: 'basket', player: 0, basket: 0, item: 'allo' }, run.snapshot());
    show(9);
    expect(cloth()).toBeGreaterThan(closed + 0.3);
    show(20);
    expect(cloth()).toBeLessThan(closed);
    world['tricks']['openings'].clear();
  });

  it('keeps everything still with less movement, but the warnings go on', () => {
    world.isReduced = true;
    plot.cloud = { by: 1, holder: 2, from: null, staysUntil: 0, ticksLeft: 200 };
    for (const [index, effect] of (['flame', 'garlic', 'herbs', 'scalded'] as const).entries()) setEffect(index, effect);
    show(40);
    const before = drawnProps(world['tricks']).map(({ matrix }) => matrix.toArray());
    const marked = drawnMarks(world['tricks']);
    show(10);
    drawnProps(world['tricks']).forEach(({ matrix }, index) => matrix.toArray().forEach((value, at) => expect(Math.abs(value - before[index][at])).toBeLessThan(0.02)));
    expect(drawnMarks(world['tricks'])).toEqual(marked);
    plot.threats = [threatOf('loaf', 1, 0, 30)];
    show();
    const [first] = drawnMarks(world['tricks']).filter(({ kind }) => kind === 'target');
    plot.threats = [threatOf('loaf', 1, 0, 5)];
    show();
    expect(drawnMarks(world['tricks']).find(({ kind }) => kind === 'target')!.share).toBeGreaterThan(first.share);
    plot.threats = [];
    plot.cloud = null;
  });

  it('never comes and goes more than three times a second', () => {
    state.players.forEach((player, index) => (player.item = ITEM_IDS[index]));
    for (const [index, effect] of (['flame', 'garlic', 'herbs', 'scalded'] as const).entries()) setEffect(index, effect);
    plot.cloud = { by: 1, holder: 2, from: null, staysUntil: 0, ticksLeft: 200 };
    show(30);
    const seen = new Map<string, number[]>();
    for (let frame = 0; frame < FRAMES_IN_THREE_SECONDS; frame++) {
      show();
      const counts = new Map<ShapeId, number>();
      for (const { id, matrix } of drawnProps(world['tricks'])) {
        const turn = (counts.get(id) ?? 0) + 1;
        counts.set(id, turn);
        const name = `${id} ${turn}`;
        seen.set(name, [...(seen.get(name) ?? []), new Vector3().setFromMatrixScale(matrix).length()]);
      }
    }
    for (const [name, sizes] of seen) {
      expect([name, sizes.length]).toEqual([name, FRAMES_IN_THREE_SECONDS]);
      const steps = sizes.slice(1).map((size, index) => size - sizes[index]).filter((step) => Math.abs(step) > 1e-6);
      const turns = steps.slice(1).filter((step, index) => step * steps[index] < 0).length;
      expect([name, turns <= 18]).toEqual([name, true]);
    }
    plot.cloud = null;
  });

  it('outlines in cream the dangers that are not at rest, and only under the ink', () => {
    const { mesh } = world['hazards']['outlines'];
    const outlined = (): number => (mesh.visible ? (mesh.geometry as InstancedBufferGeometry).instanceCount : 0);
    let most = 0;
    for (let tick = 700; tick < 1200; tick += 25) {
      state.tick = tick;
      state.players[0].effects.inked = 0;
      show();
      expect(outlined()).toBe(0);
      setEffect(0, 'inked');
      show();
      most = Math.max(most, outlined());
    }
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThan(level.hazards.length);
  });

  describe('with the most that a race can put on the screen', () => {
    const basketsShown = (): number => props().filter((id) => id === 'basket').length;
    const crowd = (far: 'cloud' | 'octopus'): void => {
      (['allo', 'queimada', 'allo', 'polbo'] as const).forEach((item, index) => (state.players[index].item = item));
      (['flame', 'garlic', 'garlic', 'flame'] as const).forEach((effect, index) => setEffect(index, effect));
      ([far === 'cloud' ? 'drizzled' : 'slapped', far === 'octopus' ? 'gripped' : 'slapped', 'scalded', 'inked'] as const).forEach((effect, index) => setEffect(index, effect));
      if (far === 'octopus') world.react({ type: 'trick', player: 1, trick: 'polbo', by: 3 });
      if (far === 'cloud') plot.cloud = { by: 1, holder: 0, from: null, staysUntil: 0, ticksLeft: 200 };
      if (far === 'cloud') plot.puddles = [0, 1, 2, 3, 4, 5].map((step) => ({ x: step, z: 1, ticksLeft: 200 }));
      plot.slaps = [{ by: 2, victim: 3, ticksLeft: Math.floor(SLAP.warnTicks / 2) }];
      plot.threats = [threatOf('chestnut', 2, 0, WARN_TICKS.chestnut / 2)];
      plot.bodies = [bodyOf('vieira', 0), bodyOf('platano', 1), bodyOf('platano', 2, { id: 7 }), bodyOf('platano', 3, { id: 8 })];
      show(20);
    };

    it.each(['cloud', 'octopus'] as const)('fits in 4000 triangles and two draws with the %s, taking outlines away but nothing else', (far) => {
      crowd(far);
      const shown = drawnProps(world['tricks']);
      const triangles = shown.reduce((total, prop) => total + prop.triangles, 0);
      const draws = world['tricks'].group.children.filter((child: Object3D) => child.visible) as Mesh[];
      expect(draws).toHaveLength(2);
      expect(draws.some(({ castShadow }) => castShadow)).toBe(false);
      expect(triangles).toBeLessThanOrEqual(MOST_TRIANGLES);
      expect(basketsShown()).toBe(state.tricks!.baskets.length);
      expect(shown.filter(({ id }) => id === 'peel')).toHaveLength(3);
      expect([shown.length < MOST_PROPS, marks().length < MOST_MARKS]).toEqual([true, true]);
      expect(shown[0].triangles).toBe(trianglesOf(shown[0].id));
    });
  });

  it('draws one squid while it squirts, and the same one saying sorry afterwards', () => {
    plot.threats = [threatOf('tinta', 1, 0, 20)];
    show(5);
    expect(props().filter((id) => id === 'tinta')).toHaveLength(1);
    plot.threats = [];
    show();
    expect(props().filter((id) => id === 'tinta')).toHaveLength(1);
    show(60);
    expect(props()).not.toContain('tinta');
  });

  it('lets go of all it made', () => {
    const stage = new TrickStage(level, createToyMaterial(), world.vision, () => 0);
    const { group } = stage;
    const [drawn, laid] = [stage['props'], stage['marks']];
    const freed = vi.fn();
    drawn.mesh.geometry.addEventListener('dispose', freed);
    laid.mesh.geometry.addEventListener('dispose', freed);
    laid.mesh.material.addEventListener('dispose', freed);
    stage.dispose();
    expect(freed).toHaveBeenCalledTimes(3);
    expect(group.children).toHaveLength(0);
  });
});
