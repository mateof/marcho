import { Color, DataTexture, type InstancedBufferGeometry, type Mesh, type MeshBasicMaterial, SkinnedMesh, Sprite } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MatchRun } from '../../src/game/MatchRun';
import { PLAYER_COLOURS } from '../../src/render/core/palette';
import { EdgeMarks } from '../../src/render/effects/EdgeMarks';
import { WorldView } from '../../src/render/WorldView';
import { generateLevel } from '../../src/sim/maze/generate';
import { grant } from '../../src/sim/tricks/effects';
import type { MatchState } from '../../src/sim/types';
import { stubCanvas } from '../support/blankCanvas';
import { drawnMarks } from '../support/drawnTricks';
import { ALL_TRICKS } from '../support/trickArena';

const ROLES = ['maruxa', 'suso', 'pura', 'anxo'] as const;
const level = generateLevel('normal', 5, 1, 'redes');

describe.each([0, 2])('the world seen from seat %i', (own) => {
  const other = own === 0 ? 1 : 0;
  let world: WorldView;
  let run: MatchRun;
  let state: MatchState;
  const draw = (frames = 1, delta = 1 / 30): void => {
    for (let frame = 0; frame < frames; frame++) world.update(run.snapshot(), delta);
  };
  const edgeMarks = (): number => {
    const { visible, geometry } = world.scene.children.find((child) => (child as Mesh).renderOrder === new EdgeMarks().mesh.renderOrder && 'geometry' in child) as Mesh<InstancedBufferGeometry>;
    return visible ? geometry.instanceCount : 0;
  };

  beforeEach(() => {
    stubCanvas();
    const steps = WorldView.assemble({ level, entrants: ROLES.map((role) => ({ role })), atlas: new DataTexture(), speech: () => 'Ti', own });
    let step = steps.next();
    while (!step.done) step = steps.next();
    world = step.value;
    world.isReduced = true;
    run = new MatchRun(level, { map: 'redes', difficulty: 'normal', seed: 5, round: 1, rules: ALL_TRICKS, seats: ROLES.map((character) => ({ character, skill: 'easy' })), own });
    run.skipOverview();
    state = run.state;
  });

  afterEach(() => {
    world.dispose();
    vi.unstubAllGlobals();
  });

  const spreadOut = (): void => {
    state.tick = 700;
    state.players.forEach((player, index) => Object.assign(player, { x: index * 18 - 27, z: 0 }));
    run.advance(1 / 60);
    run.advance(1 / 60);
  };

  it('keeps the camera on its own player and never hides it', () => {
    spreadOut();
    draw(60);
    const places = run.snapshot().places;
    expect(world.rig.focus.x).toBeCloseTo(places[own].x, 1);
    const holders = world['players']['actors'].map(({ model }) => model.mesh.parent!.visible);
    expect(holders[own]).toBe(true);
    expect(holders[3 - own]).toBe(false);
  });

  it('puts the silhouette and the mark of before the race on its own player, in the colour of its seat', () => {
    draw();
    const colours = world['players']['actors'].map(({ model }) => model.mesh.children.filter((child) => child instanceof SkinnedMesh).map((layer) => ((layer as SkinnedMesh).material as MeshBasicMaterial).color.getHex()));
    expect(colours.map((layers) => layers.length > 0)).toEqual(ROLES.map((_, seat) => seat === own));
    expect(colours[own]).toContain(PLAYER_COLOURS[own]);
    const mark = world.scene.children.find((child) => child instanceof Sprite)!;
    expect([mark.position.x, mark.position.z]).toEqual([expect.closeTo(run.snapshot().places[own].x), expect.closeTo(run.snapshot().places[own].z)]);
  });

  it('keeps the colour and the shape of every seat on the floor, with its own on top', () => {
    draw();
    const { geometry } = world['players'].tokens.mesh;
    const seats = ROLES.map((_, slot) => geometry.getAttribute('look').getX(slot));
    expect([...seats].sort()).toEqual([0, 1, 2, 3]);
    expect(seats.at(-1)).toBe(own);
    seats.forEach((seat, slot) => {
      const tint = geometry.getAttribute('tint');
      expect(new Color(tint.getX(slot), tint.getY(slot), tint.getZ(slot)).getHex()).toBe(PLAYER_COLOURS[seat]);
      expect(geometry.getAttribute('place').getX(slot)).toBeCloseTo(run.snapshot().places[seat].x);
    });
  });

  it('stains its screen with the ink of its own player and not with that of another', () => {
    spreadOut();
    grant(state.players[other], 'inked');
    draw();
    expect(world['ink'].mesh.visible).toBe(false);
    expect(world['hazards'].isInked).toBe(false);
    grant(state.players[own], 'inked');
    draw();
    expect(world['ink'].mesh.visible).toBe(true);
    expect(world['hazards'].isInked).toBe(true);
  });

  it('shakes only with the blows that its own player takes', () => {
    spreadOut();
    draw();
    world.react({ type: 'stun', player: other, hazard: 0 });
    expect(world['shake']).toBe(0);
    world.react({ type: 'stun', player: own, hazard: 0 });
    expect(world['shake']).toBeGreaterThan(0);
  });

  it('marks at the edge the chaser that comes for its own player, and the cloud that another sends to it', () => {
    spreadOut();
    Object.assign(state.chaser, { x: 30, z: 30, mode: 'chasing', target: other });
    state.movers = [];
    draw();
    const calm = edgeMarks();
    state.chaser.target = own;
    draw();
    expect(edgeMarks()).toBe(calm + 1);
    state.chaser.target = other;
    state.tricks!.threats = [{ trick: 'orballo', by: 3, victim: own, x: 0, z: 0, ticksLeft: 20, isDodged: false }];
    draw();
    expect(edgeMarks()).toBe(calm + 1);
  });

  it('finds its own player in a crowd with the shape of its seat', () => {
    spreadOut();
    for (const player of state.players) Object.assign(player, { x: 0, z: 0 });
    run.advance(1 / 60);
    run.advance(1 / 60);
    draw();
    const marks = drawnMarks(world['tricks']).filter(({ kind }) => kind === 'own');
    expect(marks).toHaveLength(1);
    const look = world['tricks']['marks'].mesh.geometry.getAttribute('look');
    const slot = drawnMarks(world['tricks']).findIndex(({ kind }) => kind === 'own');
    expect(look.getW(slot)).toBe(own);
  });

  it('lays on its side only the coffee pot that its own player has drunk', () => {
    spreadOut();
    state.players[other].sips = [{ turbo: 0, readyAt: 9000 }];
    state.players[own].sips = [{ turbo: 1, readyAt: 9000 }];
    draw(60);
    const [first, second] = world['rides']['turbos']['tips'];
    expect([first, second]).toEqual([expect.closeTo(0), expect.closeTo(1)]);
  });
});
