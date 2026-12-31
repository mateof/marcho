import { DataTexture, type Matrix4, Mesh, MeshBasicMaterial, type ShaderMaterial, Vector3 } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MatchRun } from '../../src/game/MatchRun';
import { EdgeMarks } from '../../src/render/effects/EdgeMarks';
import { type Blot, blotsOn, InkLayer, isUnderInk } from '../../src/render/effects/InkLayer';
import { OwnMark } from '../../src/render/effects/OwnMark';
import { Vignette } from '../../src/render/effects/Vignette';
import type { Vision } from '../../src/render/core/Vision';
import type { GroundAt } from '../../src/render/maze/ground';
import type { ShapeId } from '../../src/render/tricks/Props';
import { TrickStage } from '../../src/render/tricks/TrickStage';
import { type Snapshot, WorldView } from '../../src/render/WorldView';
import { generateLevel } from '../../src/sim/maze/generate';
import { grant } from '../../src/sim/tricks/effects';
import { SHELL } from '../../src/sim/tricks/tables';
import { ITEM_IDS, type Threat } from '../../src/sim/tricks/types';
import { stubCanvas } from '../support/blankCanvas';
import { drawnMarks, drawnProps, pointOnMark } from '../support/drawnTricks';
import { ALL_TRICKS, bodyAt, trickArena } from '../support/trickArena';

const SCREENS = [[320, 568], [360, 640], [390, 844], [844, 390], [1280, 800], [1920, 1080]] as const;
const GRID = 90;

beforeEach(stubCanvas);
afterEach(() => vi.unstubAllGlobals());

function coveredShare(blots: readonly Blot[], width: number, height: number): number {
  const nowhere = { x: 0, y: 0, radius: -1 };
  let covered = 0;
  for (let column = 0; column < GRID; column++) {
    for (let row = 0; row < GRID; row++) if (isUnderInk({ x: ((column + 0.5) / GRID) * width, y: ((row + 0.5) / GRID) * height }, blots, nowhere)) covered++;
  }
  return covered / GRID ** 2;
}

function race(): { world: WorldView; run: MatchRun; draw: (delta?: number) => void } {
  const level = generateLevel('easy', 3);
  const seats = ['maruxa', 'suso', 'pura', 'anxo'].map((character) => ({ character, skill: 'easy' as const }));
  const steps = WorldView.assemble({ level, entrants: (['maruxa', 'suso', 'pura', 'anxo'] as const).map((role) => ({ role })), atlas: new DataTexture(), speech: () => 'Ola' });
  let step = steps.next();
  while (!step.done) step = steps.next();
  const world = step.value;
  world.rig.resize(1280, 800);
  const run = new MatchRun(level, { map: 'porto', difficulty: 'easy', seed: 3, round: 0, rules: ALL_TRICKS, seats });
  run.skipOverview();
  while (run.state.tick < 5) run.advance(1 / 30);
  const draw = (delta = 1 / 30): void => world.update(run.snapshot(), delta);
  for (let frame = 0; frame < 20; frame++) draw();
  return { world, run, draw };
}

const partOf = ({ world }: { world: WorldView }, order: number): Mesh => world.scene.children.find((child): child is Mesh => child instanceof Mesh && child.renderOrder === order)!;
const INK = new InkLayer().mesh.renderOrder;

function threat(trick: Threat['trick'], extras: Partial<Threat> = {}): Threat {
  return { trick, by: 1, victim: 0, x: 0, z: 0, ticksLeft: 20, isDodged: false, ...extras };
}

describe('the ink on the screen', () => {
  it.each(SCREENS)('covers something and never more than a third and a bit of a screen of %i by %i, from the splash to the last drop', (width, height) => {
    for (const drained of [0, 0.25, 0.5, 0.75, 1]) {
      const share = coveredShare(blotsOn(width, height, 1, drained), width, height);
      expect(share).toBeLessThanOrEqual(0.35);
      if (drained === 0) expect(share).toBeGreaterThan(0.2);
      if (drained === 1) expect(share).toBe(0);
    }
  });

  it('leaves two cells free around the player wherever they are', () => {
    const blots = blotsOn(360, 640, 1, 0);
    const clearing = { x: blots[0].x + 30, y: blots[0].y, radius: 90 };
    expect(isUnderInk({ x: clearing.x + 5, y: clearing.y }, blots, clearing)).toBe(false);
    expect(isUnderInk({ x: clearing.x + 5, y: clearing.y }, blots, { ...clearing, radius: 1 })).toBe(true);
  });

  it('goes over the dusk of the edges and under the marks, the bubbles and the rest of the warnings', () => {
    expect(INK).toBeGreaterThan(new Vignette().mesh.renderOrder);
    expect(INK).toBeLessThan(new EdgeMarks().mesh.renderOrder);
    expect(INK).toBeLessThan(new OwnMark('Ti').sprite.renderOrder);
  });

  it('peeks in during the warning, fills in when it hits and goes away with the effect', () => {
    const match = race();
    const { state } = match.run;
    const largest = (): number => Math.max(...(partOf(match, INK).material as ShaderMaterial).uniforms.blots.value.map(({ z }: { z: number }) => z));
    expect(partOf(match, INK).visible).toBe(false);
    state.tricks!.threats = [threat('tinta')];
    for (let frame = 0; frame < 20; frame++) match.draw();
    const peeking = largest();
    expect(partOf(match, INK).visible).toBe(true);
    state.tricks!.threats = [];
    grant(state.players[0], 'inked');
    for (let frame = 0; frame < 20; frame++) match.draw();
    expect(largest()).toBeGreaterThan(peeking * 2);
    state.players[0].effects.inked = 0;
    match.draw();
    expect(partOf(match, INK).visible).toBe(false);
    match.world.dispose();
  });

  it('is only for whoever is stained, and stays still with less movement', () => {
    const match = race();
    const { state } = match.run;
    grant(state.players[1], 'inked');
    match.draw();
    expect(partOf(match, INK).visible).toBe(false);
    match.world.isReduced = true;
    grant(state.players[0], 'inked');
    match.draw();
    const { uniforms } = partOf(match, INK).material as ShaderMaterial;
    const before = JSON.stringify(uniforms.blots.value);
    state.players[0].effects.inked = 20;
    match.draw();
    expect(JSON.stringify(uniforms.blots.value)).toBe(before);
    expect(uniforms.strength.value).toBe(0.5);
    match.world.dispose();
  });
});

describe('the marks at the edge', () => {
  const kindsOf = (match: ReturnType<typeof race>): number[] => {
    const { visible, geometry } = partOf(match, new EdgeMarks().mesh.renderOrder);
    const count = visible ? (geometry as Mesh['geometry'] & { instanceCount: number }).instanceCount : 0;
    return Array.from({ length: count }, (_, index) => geometry.getAttribute('kind').getX(index));
  };

  it('tell of a shell that comes from out of sight, and of a cloud sent from there', () => {
    const match = race();
    const { state, level } = match.run;
    const [me] = state.players;
    const plain = kindsOf(match);
    const along = 12;
    level.passages.fill(15);
    vi.spyOn(match.world.vision, 'sees').mockReturnValue(false);
    const far = { ...bodyAt(me.x - 8, me.z), trick: 'vieira' as const, vx: SHELL.speed };
    match.world.update({ ...match.run.snapshot(), bodies: [far] }, 0);
    expect(kindsOf(match)).toContain(4);
    match.world.update({ ...match.run.snapshot(), bodies: [{ ...far, vx: -SHELL.speed }] }, 0);
    expect(kindsOf(match)).not.toContain(4);
    match.world.update({ ...match.run.snapshot(), bodies: [{ ...far, by: 0, bouncesLeft: SHELL.bounces - 1 }] }, 0);
    expect(kindsOf(match)).not.toContain(4);
    match.world.update({ ...match.run.snapshot(), bodies: [{ ...far, by: 0, bouncesLeft: SHELL.bounces - 2 }] }, 0);
    expect(kindsOf(match)).toContain(4);
    state.players[1].x = me.x + along;
    state.tricks!.threats = [threat('orballo')];
    match.draw();
    expect(kindsOf(match)).toContain(5);
    state.tricks!.threats = [threat('orballo', { victim: 2 })];
    match.draw();
    expect(kindsOf(match)).not.toContain(5);
    expect(plain).not.toContain(4);
    match.world.dispose();
  });
});

describe('the shapes of the tricks', () => {
  const kindsIn = ({ world }: ReturnType<typeof race>): string[] => [...new Set([...drawnProps(world['tricks']).map(({ id }) => id), ...drawnMarks(world['tricks']).map(({ kind }) => kind)])];

  it('show each item in the hand and each thing on the way or on the floor', () => {
    const match = race();
    const { state } = match.run;
    const tricks = state.tricks!;
    tricks.baskets = [];
    const [me] = state.players;
    const at = { x: me.x, z: me.z };
    match.draw();
    expect(kindsIn(match)).toEqual(['own']);
    for (const item of ITEM_IDS) {
      me.item = item;
      match.draw();
      expect(kindsIn(match)).toEqual([item, 'own']);
    }
    me.item = null;
    const looks = { chestnut: ['chestnut', 'target'], loaf: ['loaf', 'target'], fire: ['dot'], orballo: ['orballo', 'shadow'], tinta: ['tinta'], polbo: ['polbo', 'raxo', 'raxoTip'] } as const;
    for (const [trick, look] of Object.entries(looks) as [Threat['trick'], readonly string[]][]) {
      tricks.threats = [threat(trick, trick === 'fire' ? { ...at, by: 0 } : at)];
      match.draw();
      expect(kindsIn(match), trick).toEqual(expect.arrayContaining([...look]));
      tricks.threats = [];
      for (let frame = 0; frame < 30; frame++) match.draw();
      expect(kindsIn(match), trick).toEqual(['own']);
    }
    for (const [trick, look] of [['platano', 'peel'], ['vieira', 'vieira'], ['fire', 'fire']] as const) {
      match.world.update({ ...match.run.snapshot(), bodies: [{ ...bodyAt(at.x, at.z), trick, vx: 0.1 }] }, 0);
      expect(new Set(drawnProps(match.world['tricks']).map(({ id }) => id)), trick).toEqual(new Set([look]));
    }
    const dressed = { flame: ['pot', 'flame', 'flames'], umbrella: ['umbrella'], garlic: ['collar', 'smell'], herbs: ['dot', 'trail'], pepper: ['trail'], gripped: ['coil'] } as const;
    for (const effect of ['flame', 'umbrella', 'garlic', 'herbs', 'pepper', 'gripped'] as const) {
      me.effects[effect] = 40;
      match.draw();
      expect(kindsIn(match), effect).toEqual(expect.arrayContaining([...dressed[effect]]));
      me.effects[effect] = 0;
      for (let frame = 0; frame < 10; frame++) match.draw();
      expect(kindsIn(match), effect).toEqual(['own']);
    }
    match.world.dispose();
  });
});

describe('the tricks on a slope', () => {
  const slope: GroundAt = (x) => x / 2;
  const cliff: GroundAt = (x) => (x < 1 ? 2 : 0);

  function onGround(groundAt: GroundAt): { stage: TrickStage; snapshot: Snapshot; partsOf: (id: ShapeId) => Matrix4[]; draw: (extras?: Partial<Snapshot>) => void } {
    const { level, state } = trickArena(2);
    level.passages.fill(15);
    state.tricks!.baskets = [];
    const stage = new TrickStage(level, new MeshBasicMaterial(), { sees: () => true } as unknown as Vision, groundAt);
    const places = [{ x: 0, z: 0, height: 0 }, { x: 6, z: 0, height: 0 }];
    const snapshot: Snapshot = { state, tick: 0, places, chaser: { x: 0, z: 0, facingX: 0, facingZ: 1 } as Snapshot['chaser'], pack: [], movers: [], gulls: [], bodies: [] };
    const partsOf = (id: ShapeId): Matrix4[] => drawnProps(stage).filter((prop) => prop.id === id).map(({ matrix }) => matrix);
    return { stage, snapshot, partsOf, draw: (extras = {}) => stage.update({ ...snapshot, ...extras }, [null, null], 0, 1 / 60) };
  }

  const placeOf = (matrix: Matrix4): Vector3 => new Vector3().setFromMatrixPosition(matrix);

  it('stretch the arm along the ground, without gaps from one end to the other', () => {
    const { snapshot, partsOf, draw } = onGround(slope);
    snapshot.state.tricks!.threats = [threat('polbo', { by: 0, victim: 1, ticksLeft: 0 })];
    draw();
    const pieces = [...partsOf('raxo'), ...partsOf('raxoTip')];
    expect(pieces).toHaveLength(6);
    const ends = pieces.map((piece) => [-0.32, 0.32].map((end) => new Vector3(0, 0, end).applyMatrix4(piece)));
    expect(ends[0][0].distanceTo(new Vector3(0, 1.1, 0))).toBeLessThan(0.3);
    expect(ends.at(-1)![1].distanceTo(new Vector3(6, 3.6, 0))).toBeLessThan(0.5);
    ends.slice(1).forEach(([start], piece) => {
      expect(start.x).toBeLessThan(ends[piece][1].x);
      expect(start.distanceTo(ends[piece][1])).toBeLessThan(0.35);
    });
    for (const { x, y } of ends.flat()) {
      expect(y).toBeGreaterThan(slope(x, 0) + 0.2);
      expect(y).toBeLessThan(slope(x, 0) + 1.5);
    }
  });

  it('fly from the height of whoever throws to the height of the ring, whatever the ground does between them', () => {
    const { snapshot, partsOf, draw } = onGround(cliff);
    const heightAt = (ticksLeft: number): number => {
      snapshot.state.tricks!.threats = [threat('chestnut', { by: 0, victim: 1, x: 6, ticksLeft })];
      draw();
      return placeOf(partsOf('chestnut')[0]).y;
    };
    const heights = Array.from({ length: 36 }, (_, tick) => heightAt(36 - tick));
    expect(heights[0]).toBeGreaterThan(4);
    expect(heights.at(-1)).toBeLessThan(0.8);
    heights.slice(1).forEach((height, tick) => expect(Math.abs(height - heights[tick])).toBeLessThan(0.35));
  });

  it('lay flat on the slope what is on the floor, and keep upright what is in the hand', () => {
    const uprightOf = (matrix: Matrix4): number => new Vector3(0, 1, 0).transformDirection(matrix).y;
    const [onTheSlope, onTheFlat] = [slope, () => 0].map((groundAt: GroundAt) => {
      const { stage, snapshot, partsOf, draw } = onGround(groundAt);
      snapshot.state.tricks!.puddles = [{ x: 2, z: 0, ticksLeft: 100 }];
      snapshot.state.players[0].item = 'platano';
      draw({ bodies: [bodyAt(3, 0)] });
      const puddle = drawnMarks(stage).findIndex(({ kind }) => kind === 'puddle');
      return { rim: pointOnMark(stage, puddle, 0.9, 0), upright: [...partsOf('platano'), ...partsOf('peel')].map(uprightOf) };
    });
    expect(onTheSlope.rim.y - slope(onTheSlope.rim.x, 0)).toBeCloseTo(0.06);
    const [[held, dropped], [heldOnTheFlat, droppedOnTheFlat]] = [onTheSlope.upright, onTheFlat.upright];
    expect(held).toBeCloseTo(heldOnTheFlat);
    expect(droppedOnTheFlat).toBeCloseTo(1);
    expect(dropped).toBeLessThan(0.95);
  });

  it('drop the scallop from an edge little by little', () => {
    const { partsOf, draw } = onGround(cliff);
    const heights = Array.from({ length: 30 }, (_, frame) => {
      draw({ bodies: [{ ...bodyAt(frame * SHELL.speed, 0), trick: 'vieira', vx: SHELL.speed }] });
      return placeOf(partsOf('vieira')[0]).y;
    });
    expect(heights[0]).toBeCloseTo(2 + 0.6);
    expect(heights.at(-1)).toBeCloseTo(0.6);
    heights.slice(1).forEach((height, frame) => expect(heights[frame] - height).toBeLessThan(0.3));
  });

  it('keep the cloud over the head of whoever is in the air', () => {
    const { snapshot, partsOf, draw } = onGround(cliff);
    snapshot.state.tricks!.cloud = { by: 1, holder: 0, from: null, staysUntil: 0, ticksLeft: 100 };
    draw();
    const [resting] = partsOf('orballo').map(placeOf);
    draw({ places: [{ ...snapshot.places[0], height: 1.5 }, snapshot.places[1]] });
    expect(placeOf(partsOf('orballo')[0]).y - resting.y).toBeCloseTo(1.5);
  });

  it('stop the flame at its reach and at the first wall, and the arm at the corner', () => {
    const { level, state } = trickArena(2);
    state.tricks!.baskets = [];
    const { x } = state.players[0];
    const stage = new TrickStage(level, new MeshBasicMaterial(), { sees: () => true } as unknown as Vision, () => 0);
    const places = [{ x, z: 0, height: 0 }, { x: x + 1, z: 5, height: 0 }];
    const draw = (extras: Partial<Snapshot>): void => stage.update({ state, tick: 0, places, chaser: { x: 0, z: 0, facingX: 0, facingZ: 1 } as Snapshot['chaser'], pack: [], movers: [], gulls: [], bodies: [], ...extras }, [null, null], 0, 1 / 60);
    const tips = (id: ShapeId, tip: Vector3): Vector3[] => drawnProps(stage).filter((prop) => prop.id === id).map(({ matrix }) => tip.clone().applyMatrix4(matrix));
    const flame = { ...bodyAt(x, 0), trick: 'fire' as const, by: 0, ticksLeft: 30 };
    draw({ bodies: [{ ...flame, vx: 1 }] });
    const along = Math.max(...tips('fire', new Vector3(0, 0.66, 0)).map((tip) => tip.x - x));
    expect(along).toBeGreaterThan(2.7);
    expect(along).toBeLessThanOrEqual(3.02);
    draw({ bodies: [{ ...flame, vz: 1 }] });
    const across = Math.max(...tips('fire', new Vector3(0, 0.66, 0)).map((tip) => tip.z));
    expect(across).toBeGreaterThan(0.8);
    expect(across).toBeLessThan(1.3);
    state.tricks!.threats = [threat('polbo', { by: 0, victim: 1, ticksLeft: 0 })];
    draw({});
    expect(Math.max(...tips('raxoTip', new Vector3(0, 0, 0.44)).map((tip) => tip.z))).toBeLessThan(1.4);
  });

  it('leave clear of ink the player who is up on a hill, not the street below', () => {
    const { rig } = race().world;
    const ink = new InkLayer();
    const { state } = trickArena(2);
    grant(state.players[0], 'inked');
    const at = { x: rig.focus.x, y: 3, z: rig.focus.z };
    ink.update(state, at, rig, 1);
    const { y } = new Vector3(at.x, at.y, at.z).project(rig.camera);
    expect(ink.mesh.material.uniforms.clearing.value.y).toBeCloseTo(((1 - y) / 2) * rig.size[1]);
    expect(ink.mesh.material.uniforms.clearing.value.y).toBeLessThan(rig.size[1] / 2 - 20);
  });
});
