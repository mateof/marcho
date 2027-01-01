import { type BufferGeometry, type InstancedMesh, DataTexture, Matrix4, type Mesh, type Object3D, Vector3 } from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MatchRun } from '../../src/game/MatchRun';
import { ShapeBuilder } from '../../src/render/core/ShapeBuilder';
import { exitPlace } from '../../src/render/maze/Exits';
import { CLIFF, groundOf } from '../../src/render/maze/ground';
import { buildLedges, ledgeOf } from '../../src/render/maze/ledges';
import { buildCrossings, channelOf, Water } from '../../src/render/maze/streams';
import type { ShapeId } from '../../src/render/tricks/Props';
import type { Building } from '../../src/render/maze/town';
import { type Snapshot, WorldView } from '../../src/render/WorldView';
import { isSolid } from '../../src/sim/maze/blocks';
import { generateLevel } from '../../src/sim/maze/generate';
import { neighbour, SIDES, STEP_X, STEP_Z } from '../../src/sim/maze/grid';
import { placeOnSlide } from '../../src/sim/slides';
import { centreX, centreZ, nearestCell } from '../../src/sim/space';
import { NO_TRICKS } from '../../src/sim/tricks';
import { SLAP } from '../../src/sim/tricks/tables';
import { MAZE, RELIEF, STREAM } from '../../src/sim/tuning';
import type { Level, StreamKind } from '../../src/sim/types';
import { stubCanvas } from '../support/blankCanvas';
import { drawnProps } from '../support/drawnTricks';
import { ALL_TRICKS } from '../support/trickArena';

const HALF = MAZE.cell / 2;
const FRAME = 1 / 60;
const SEATS = ['maruxa', 'suso', 'pura', 'anxo'] as const;
const level = generateLevel('easy', 630, 2, 'redes');
const groundAt = groundOf(level);
const spotOf = (cell: number): { x: number; z: number } => ({ x: centreX(level.size, cell), z: centreZ(level.size, cell) });
const high = Array.from(level.open.keys()).filter((cell) => !isSolid(level, cell) && level.heights[cell] >= 1);
const [forPack, forMover, ...forPlayers] = [0, 1, 2, 3, 4, 5].map((share) => high[Math.floor((share * high.length) / 6)]);
const travellers = level.hazards.flatMap(({ track }, index) => (track.length > 0 ? [index] : []));
const polbo = level.hazards.findIndex(({ kind }) => kind === 'polbo');
const heightIn = (mesh: InstancedMesh, index: number): Vector3 => {
  const matrix = new Matrix4();
  mesh.getMatrixAt(index, matrix);
  return new Vector3().setFromMatrixPosition(matrix);
};
const boxOf = (geometry: BufferGeometry): { min: Vector3; max: Vector3 } => {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
};

describe('in the hills of Redes, on top of the ground', () => {
  let world: WorldView;
  let snapshot: Snapshot;
  const childrenOf = (part: { group: Object3D }): Mesh[] => part.group.children as Mesh[];
  const expectOnGround = (y: number, { x, z }: { x: number; z: number }, above: number, slack = 0.001): void => {
    expect(groundAt(x, z)).toBeGreaterThan(0.4);
    expect(Math.abs(y - groundAt(x, z) - above)).toBeLessThan(slack);
  };

  beforeAll(() => {
    stubCanvas();
    const steps = WorldView.assemble({ level, entrants: SEATS.map((role) => ({ role })), atlas: new DataTexture(), speech: () => 'Ola' });
    let step = steps.next();
    while (!step.done) step = steps.next();
    world = step.value;
    vi.spyOn(world.vision, 'sees').mockReturnValue(true);
    const run = new MatchRun(level, { map: 'redes', difficulty: 'easy', seed: 630, round: 2, rules: ALL_TRICKS, seats: SEATS.map((character) => ({ character, skill: 'easy' })) });
    run.skipOverview();
    run.state.tick = 100;
    run.state.players.forEach((player, index) => Object.assign(player, { ...spotOf(forPlayers[index]), carries: index % 2 ? 'loaf' : 'chestnut' }));
    run.state.players[1].sinkTicks = 1;
    run.state.players[2].heldBy = polbo;
    run.state.truces.push({ helper: null, ...spotOf(forPlayers[0]), radius: 4, endsAt: 1000 });
    run.state.players.forEach((player) => {
      player.item = 'vieira';
      player.effects.flame = 60;
    });
    run.state.tricks!.slaps.push({ by: 1, victim: 0, ticksLeft: SLAP.warnTicks });
    const seen = run.snapshot();
    snapshot = {
      ...seen,
      tick: 100,
      places: forPlayers.map((cell, index) => ({ ...spotOf(cell), height: index === 3 ? 0.5 : 0 })),
      chaser: { ...seen.chaser, ...spotOf(forPack) },
      movers: travellers.map((hazard) => ({ hazard, ...spotOf(forMover), facingX: 1, facingZ: 0, isActive: true })),
      bodies: [{ id: 0, trick: 'vieira', by: 2, ...spotOf(forMover), vx: 0.1, vz: 0, ticksLeft: 60, bouncesLeft: 1, warned: [], passed: [] }],
      gulls: forPlayers.map((cell, target) => ({ target, phase: 'falling', ticksLeft: 0, ...spotOf(cell) })),
    };
    world.update({ ...snapshot, gulls: snapshot.gulls.map((gull) => ({ ...gull, phase: 'following', ticksLeft: 1 })) }, FRAME);
    world.react({ type: 'shout', player: 0, count: 1 });
    world.react({ type: 'gullMisses', player: 1 });
    world.react({ type: 'chaserDefeated', player: 0 });
    world.update(snapshot, FRAME);
  });

  afterAll(() => {
    world.dispose();
    vi.unstubAllGlobals();
  });

  it('stand the dangers that wait and the ones that travel, with their mats', () => {
    const mats = childrenOf(world['hazards'])[0] as InstancedMesh;
    level.hazards.forEach(({ cell }, index) => {
      expectOnGround(heightIn(mats, index).y, spotOf(cell), 0, 0.1);
      const { position } = world['hazards'].models[index].group;
      const place = spotOf(travellers.includes(index) ? forMover : cell);
      expect([position.x, position.z]).toEqual([place.x, place.z]);
      expectOnGround(position.y, place, 0);
    });
    expect(travellers.length).toBeGreaterThan(0);
  });

  it('stand the neighbours who help', () => {
    expect(world['helpers'].actors.length).toBeGreaterThan(0);
    for (const { holder } of world['helpers'].actors) expectOnGround(holder.position.y, holder.position, 0);
  });

  it('stands whoever chases', () => {
    const [{ position }] = childrenOf(world['chaser']);
    expect(Math.hypot(position.x - snapshot.chaser.x, position.z - snapshot.chaser.z)).toBeLessThan(1);
    expectOnGround(position.y, position, 0);
  });

  it('stand the players, with what they carry over their heads', () => {
    const [, nuts, loaves] = childrenOf(world['pickups']) as InstancedMesh[];
    snapshot.places.forEach(({ x, z, height }, index) => {
      const holder = childrenOf(world['players']).find(({ position }) => position.x === x && position.z === z)!;
      expectOnGround(holder.position.y, { x, z }, height, 0.06);
      expectOnGround(heightIn(index % 2 ? loaves : nuts, index).y, { x, z }, height + 2.55, 0.07);
    });
  });

  it('stand the baskets of chestnuts, and the thrown one starts from the hand', () => {
    const [baskets, , , thrown] = childrenOf(world['pickups']) as InstancedMesh[];
    expect(level.weapons.length).toBeGreaterThan(0);
    level.weapons.forEach((cell, index) => expectOnGround(heightIn(baskets, index).y, spotOf(cell), 0.06, 0.07));
    const flight = world['pickups']['flight']!;
    expect(thrown.visible).toBe(true);
    expectOnGround(flight.from.y, snapshot.places[0], 1.8);
    expectOnGround(flight.to.y, snapshot.chaser, 0.9);
  });

  it('stand the gate, the light and the board of each exit', () => {
    const [gates, ...boards] = childrenOf(world['exits']);
    const beacons = boards.pop() as InstancedMesh;
    const corners = gates.geometry.getAttribute('position');
    const { tilt } = world.rig.shot;
    level.exits.forEach((exit, index) => {
      const { x, z } = exitPlace(level, exit, 0.75);
      const heights = Array.from({ length: corners.count }, (_, corner) => corner)
        .filter((corner) => Math.hypot(corners.getX(corner) - x, corners.getZ(corner) - z) < 3)
        .map((corner) => corners.getY(corner));
      expectOnGround(Math.min(...heights), { x, z }, 0, 0.2);
      expectOnGround(heightIn(beacons, index).y, { x, z }, 8);
      const board = boards[index];
      const way = STEP_X[exit.side] !== 0 ? { x: board.position.x, z } : { x, z: board.position.z };
      expect(groundAt(way.x, way.z)).toBeGreaterThan(0.05);
      expect(board.position.y - groundAt(way.x, way.z)).toBeCloseTo(2.3);
      expect(board.rotation.x).toBeCloseTo(-tilt);
    });
  });

  it('lie the truce, the mud and the arm of the octopus', () => {
    const { truces: [truce], mires, ropes } = world['groundEffects'] as unknown as Record<'truces' | 'mires' | 'ropes', Mesh[]>;
    const corners = truce.geometry.getAttribute('position');
    expect([truce.visible, mires[1].visible, ropes[2].visible]).toEqual([true, true, true]);
    for (let corner = 0; corner < corners.count; corner++) {
      const [x, z] = [truce.position.x + corners.getX(corner) * truce.scale.x, truce.position.z + corners.getZ(corner) * truce.scale.z];
      expect(truce.position.y + corners.getY(corner) - groundAt(x, z)).toBeCloseTo(0.045);
    }
    expectOnGround(mires[1].position.y, mires[1].position, 0.06);
    expectOnGround(ropes[2].position.y, spotOf(level.hazards[polbo].cell), 0.95, 0.06);
  });

  it('fly the gulls, and fall their shadow, their stain and their drop', () => {
    const [birds, , cream, marks] = childrenOf(world['lambonas']) as InstancedMesh[];
    const [lies, places] = [marks.geometry.getAttribute('lie'), marks.geometry.getAttribute('place')];
    expect(marks.geometry).toHaveProperty('instanceCount', forPlayers.length + 1);
    for (let mark = 0; mark <= forPlayers.length; mark++) expectOnGround(lies.getX(mark), { x: places.getX(mark), z: places.getY(mark) }, 0);
    forPlayers.forEach((cell, index) => {
      const flight = world['lambonas']['visits'][index].bird!;
      expectOnGround(heightIn(birds, index).y, spotOf(cell), flight.y);
      expectOnGround(heightIn(cream, index).y, spotOf(cell), 1.05);
    });
  });

  it('stand the baskets of the fair, what each hand holds, the flames, the slap and the rolling scallop', () => {
    const stage = world['tricks'];
    const props = drawnProps(stage);
    const those = (id: ShapeId): Vector3[] => props.filter((prop) => prop.id === id).map(({ at }) => at);
    const baskets = those('basket');
    const laid = snapshot.state.tricks!.baskets;
    const cells = laid.map(({ cell }) => cell);
    const raised = cells.filter((cell, index) => !laid[index].ride && groundAt(spotOf(cell).x, spotOf(cell).z) > 0.4);
    expect(raised.length).toBeGreaterThan(0);
    for (const cell of raised) expectOnGround(baskets[cells.indexOf(cell)].y, spotOf(cell), 0);
    const onSlides = laid.flatMap(({ ride }, index) => (ride ? [{ ride, at: baskets[index] }] : []));
    expect(onSlides.length).toBe(level.slides.length);
    for (const { ride, at } of onSlides) {
      const { x, z } = placeOnSlide(level, level.slides[ride.slide], ride.along, ride.lane);
      expect([at.x, at.z]).toEqual([expect.closeTo(x), expect.closeTo(z)]);
      expect(at.y - world['rides'].lieAt(x, z).y).toBeCloseTo(0);
      expect(at.y - groundAt(x, z)).toBeGreaterThan(0.1);
    }
    const [items, shells] = [those('vieira').slice(0, SEATS.length), those('vieira').slice(SEATS.length)];
    expect([items.length, shells.length, those('pot').length, those('hand').length]).toEqual([4, 1, 4, 1]);
    snapshot.places.forEach((place, index) => {
      expectOnGround(items[index].y, items[index], place.height + 2.75, 0.051);
      expectOnGround(those('pot')[index].y, place, place.height + 1.17, 0.15);
      for (const flame of those('flame').slice(index * 3, index * 3 + 3)) expectOnGround(flame.y, place, place.height + 1.26, 0.15);
    });
    expectOnGround(those('hand')[0].y, snapshot.places[1], 1.4, 0.6);
    expectOnGround(shells[0].y, spotOf(forMover), 0.6);
  });

  it('float the words over whoever says them', () => {
    const sprites = world['chatter'].group.children;
    expect(sprites.length).toBeGreaterThan(0);
    for (const { position } of sprites) expectOnGround(position.y, position, 3.3);
  });

  it('is every corner of the floor, seen from its own cell', () => {
    const place = world['floor'].mesh.geometry.getAttribute('position');
    let raised = 0;
    for (let first = 0; first < place.count; first += 3) {
      const [middleX, middleZ] = [0, 2].map((axis) => [0, 1, 2].reduce((sum, corner) => sum + place.getComponent(first + corner, axis), 0) / 3);
      const centre = spotOf(nearestCell(level.size, middleX, middleZ));
      for (let corner = first; corner < first + 3; corner++) {
        const [x, z] = [place.getX(corner), place.getZ(corner)];
        const ground = groundAt(x + (centre.x - x) * 0.0002, z + (centre.z - z) * 0.0002);
        if (Math.abs(ground) > 0.4) raised++;
        expect(Math.abs(place.getY(corner) - ground)).toBeLessThan(0.06);
      }
    }
    expect(raised).toBeGreaterThan(place.count / 4);
  });
});

describe('the pieces of the relief', () => {
  const cell = high.find((candidate) => SIDES.every((side) => neighbour(level.size, candidate, side) >= 0))!;
  const kinds: readonly StreamKind[] = ['leap', 'ford', 'bridge'];
  const streets = kinds.flatMap((kind) => (['x', 'z'] as const).map((axis) => ({ kind, axis })));

  it.each(streets)('cut the way along $axis with the water of a $kind, a little under the street', ({ kind, axis }) => {
    const { x, z } = spotOf(cell);
    const water = new Water({ ...level, streams: [{ cell, axis, kind }] }, groundAt);
    const { min, max } = boxOf(water.mesh.geometry);
    const [along, across] = axis === 'x' ? [max.x - min.x, max.z - min.z] : [max.z - min.z, max.x - min.x];
    expect(along).toBeCloseTo(channelOf({ kind }));
    expect(across).toBeCloseTo(MAZE.cell);
    expect([(min.x + max.x) / 2, (min.z + max.z) / 2]).toEqual([expect.closeTo(x, 3), expect.closeTo(z, 3)]);
    expect(groundAt(x, z) - max.y).toBeCloseTo(0.13);
    const [flow, place] = [water.mesh.geometry.getAttribute('flow'), water.mesh.geometry.getAttribute('position')];
    for (let corner = 0; corner < place.count; corner++) {
      const [offsetX, offsetZ] = [place.getX(corner) - x, place.getZ(corner) - z];
      expect(Math.abs(flow.getX(corner))).toBeCloseTo(Math.abs(axis === 'x' ? offsetX : offsetZ), 3);
    }
    water.dispose();
  });

  it.each(streets)('lay the banks of a $kind across the way along $axis, at the height of the street', ({ kind, axis }) => {
    const { x, z } = spotOf(cell);
    const shape = new ShapeBuilder();
    buildCrossings(shape, { ...level, streams: [{ cell, axis, kind }] }, groundAt);
    const { min, max } = boxOf(shape.build());
    const [along, across] = axis === 'x' ? [max.x - min.x, max.z - min.z] : [max.z - min.z, max.x - min.x];
    expect(across).toBeGreaterThan(MAZE.cell - 0.1);
    expect(along).toBeLessThan(MAZE.cell - 0.1);
    expect(max.y).toBeGreaterThan(groundAt(x, z));
    expect(max.y).toBeLessThan(groundAt(x, z) + 0.7);
    expect(min.y).toBeCloseTo(groundAt(x, z) - 0.52, 1);
  });

  it.each(SIDES)('raise the wall of a drop towards side %i, from the street below to the one above', (side) => {
    const to = neighbour(level.size, cell, side);
    const heights = level.heights.slice();
    heights[to] = heights[cell] - RELIEF.dropLevels;
    const place: Level = { ...level, heights, drops: [{ from: cell, to }] };
    const [above, below] = [spotOf(cell), spotOf(to)];
    const top = heights[cell] * RELIEF.levelHeight;
    const ledge = ledgeOf(place, place.drops[0]);
    expect([ledge.x, ledge.z, ledge.top]).toEqual([expect.closeTo((above.x + below.x) / 2, 3), expect.closeTo((above.z + below.z) / 2, 3), expect.closeTo(top)]);
    expect([Math.sin(ledge.turn), Math.cos(ledge.turn)]).toEqual([expect.closeTo(STEP_X[side]), expect.closeTo(STEP_Z[side])]);
    const shape = new ShapeBuilder();
    buildLedges(shape, place);
    const { min, max } = boxOf(shape.build());
    const middle = { x: (min.x + max.x) / 2, z: (min.z + max.z) / 2 };
    expect((middle.x - ledge.x) * STEP_X[side] + (middle.z - ledge.z) * STEP_Z[side]).toBeGreaterThan(HALF / 4);
    expect(STEP_X[side] !== 0 ? max.z - min.z : max.x - min.x).toBeGreaterThan(MAZE.corridor);
    expect(max.y - top).toBeLessThan(CLIFF / 4);
    expect(max.y).toBeGreaterThan(top);
    expect(min.y).toBeCloseTo(top - RELIEF.dropLevels * RELIEF.levelHeight, 0);
  });
});

it.each([
  { seed: 5, round: 0 },
  { seed: 7, round: 3 },
])('lowers in the race whatever hides a stream to jump in the maze $seed, and nothing in the overview', ({ seed, round }) => {
  const level = generateLevel('normal', seed, round, 'redes');
  stubCanvas();
  const steps = WorldView.assemble({ level, entrants: SEATS.map((role) => ({ role })), atlas: new DataTexture(), speech: null });
  let step = steps.next();
  while (!step.done) step = steps.next();
  const world = step.value;
  const run = new MatchRun(level, { map: 'redes', difficulty: 'normal', seed, round, rules: NO_TRICKS, seats: SEATS.map((character) => ({ character, skill: 'easy' })) });
  const { buildings, lowering } = world['walls'] as unknown as { buildings: readonly Building[]; lowering: { dips: Float32Array } };
  const leaps = level.streams.filter(({ kind, axis }) => kind === 'leap' && axis === 'x').map(({ cell }) => ({ x: centreX(level.size, cell), z: centreZ(level.size, cell) }));
  const inFront = [...buildings.keys()].filter((index) => {
    const { x, z, width, depth } = buildings[index];
    return leaps.some((leap) => Math.abs(x - leap.x) < width / 2 + STREAM.width / 2 && z > leap.z && z - depth / 2 < leap.z + MAZE.cell / 2);
  });
  expect(inFront.length).toBeGreaterThanOrEqual(leaps.length);
  world.update(run.snapshot(), 1);
  expect(Math.max(...lowering.dips)).toBe(0);
  run.skipOverview();
  while (run.state.tick < 5) {
    run.advance(0.05);
    world.update(run.snapshot(), 0.05);
  }
  expect(inFront.map((index) => lowering.dips[index])).toEqual(inFront.map(() => 1));
  expect(lowering.dips.filter((dip) => dip > 0).length).toBeLessThan(buildings.length / 10);
  world.dispose();
  vi.unstubAllGlobals();
});
