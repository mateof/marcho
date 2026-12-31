import { DataTexture, type InstancedMesh, Mesh, type Object3D, type ShaderMaterial } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MatchRun } from '../../src/game/MatchRun';
import { EdgeMarks } from '../../src/render/effects/EdgeMarks';
import { type Blot, blotsOn, InkLayer, isUnderInk } from '../../src/render/effects/InkLayer';
import { OwnMark } from '../../src/render/effects/OwnMark';
import { Vignette } from '../../src/render/effects/Vignette';
import { WorldView } from '../../src/render/WorldView';
import { generateLevel } from '../../src/sim/maze/generate';
import { grant } from '../../src/sim/tricks/effects';
import { SHELL } from '../../src/sim/tricks/tables';
import { ITEM_IDS, type Threat } from '../../src/sim/tricks/types';
import { stubCanvas } from '../support/blankCanvas';
import { ALL_TRICKS, bodyAt } from '../support/trickArena';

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

describe('the plain shapes of the tricks', () => {
  const shownIn = (match: ReturnType<typeof race>): number => {
    const group = match.world.scene.children.find((child: Object3D) => child.name === 'tricks')!;
    return group.children.filter((mesh) => mesh.visible && (mesh as InstancedMesh).count > 0).length;
  };

  it('show each item in the hand and each thing on the way or on the floor', () => {
    const match = race();
    const { state } = match.run;
    const tricks = state.tricks!;
    tricks.baskets = [];
    const [me] = state.players;
    const at = { x: me.x, z: me.z };
    match.draw();
    expect(shownIn(match)).toBe(0);
    for (const item of ITEM_IDS) {
      me.item = item;
      match.draw();
      expect(shownIn(match), item).toBe(1);
    }
    me.item = null;
    for (const trick of ['chestnut', 'loaf', 'fire', 'orballo', 'tinta', 'polbo'] as const) {
      tricks.threats = [threat(trick, at)];
      match.draw();
      expect(shownIn(match), trick).toBeGreaterThan(0);
    }
    tricks.threats = [];
    for (const trick of ['platano', 'vieira', 'fire'] as const) {
      match.world.update({ ...match.run.snapshot(), bodies: [{ ...bodyAt(at.x, at.z), trick, vx: 0.1 }] }, 0);
      expect(shownIn(match), trick).toBe(1);
    }
    for (const effect of ['flame', 'umbrella', 'garlic', 'herbs', 'pepper', 'gripped'] as const) {
      me.effects[effect] = 60;
      match.draw();
      expect(shownIn(match), effect).toBe(1);
      me.effects[effect] = 0;
    }
    match.world.dispose();
  });
});
