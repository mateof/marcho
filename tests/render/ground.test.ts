import { GreaterDepth, KeepStencilOp, MeshBasicMaterial, type MeshLambertMaterial, NotEqualStencilFunc, ReplaceStencilOp, SkinnedMesh } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MatchRun } from '../../src/game/MatchRun';
import { placeOf, Players } from '../../src/render/actors/Players';
import { COVERS_ORDER } from '../../src/render/actors/Silhouette';
import { drape, MOST_SPANS } from '../../src/render/actors/threadPieces';
import { Vision } from '../../src/render/core/Vision';
import { redes } from '../../src/render/maps/redes';
import { Decals } from '../../src/render/maze/Decals';
import { Floor } from '../../src/render/maze/Floor';
import { footingOf } from '../../src/render/maze/footings';
import { CLIFF, groundOf, lieOf, slopesOf } from '../../src/render/maze/ground';
import { layTown } from '../../src/render/maze/town';
import { hides, WallLowering } from '../../src/render/maze/WallLowering';
import { layWalls } from '../../src/render/maze/wallLayout';
import { isSolid } from '../../src/sim/maze/blocks';
import { generateLevel } from '../../src/sim/maze/generate';
import { type Side, SIDES, STEP_X, STEP_Z, isOpen, neighbour, sideBetween } from '../../src/sim/maze/grid';
import { centreX, centreZ } from '../../src/sim/space';
import { reel } from '../../src/sim/setbacks';
import { MAZE, PLAYER, RELIEF, STREAM } from '../../src/sim/tuning';
import { DIFFICULTIES, type Level } from '../../src/sim/types';
import { hasPassage } from '../../src/sim/walls';
import { stubCanvas } from '../support/blankCanvas';

beforeEach(stubCanvas);
afterEach(() => vi.unstubAllGlobals());

const HALF = MAZE.cell / 2;
const A_HAIR = 0.001;
const levels = DIFFICULTIES.flatMap((difficulty) => [5, 9].map((seed) => generateLevel(difficulty, seed, 0, 'redes')));

const besideEdge = ({ size }: Level, cell: number, side: Side, along: number, across: number): readonly [number, number] => [
  centreX(size, cell) + STEP_X[side] * (HALF + along) + STEP_Z[side] * across,
  centreZ(size, cell) + STEP_Z[side] * (HALF + along) + STEP_X[side] * across,
];

function levelWithDropTowards(side: Side): { level: Level; from: number; whole: Level } {
  const whole = { ...generateLevel('normal', 5), drops: [] };
  const from = Array.from(whole.open.keys()).find((cell) => {
    const to = neighbour(whole.size, cell, side);
    return to >= 0 && !hasPassage(whole, cell, side) && !hasPassage(whole, to, ((side + 2) % 4) as Side);
  })!;
  const passages = whole.passages.slice();
  passages[from] |= 1 << side;
  return { whole, from, level: { ...whole, passages, drops: [{ from, to: neighbour(whole.size, from, side) }] } };
}

describe('the height of the ground', () => {
  it('is 0 everywhere in Porto Marchar', () => {
    const groundAt = groundOf(generateLevel('normal', 5));
    for (let x = -50; x <= 50; x += 1.7) expect(groundAt(x, x * 0.6)).toBe(0);
  });

  it('is the one of the rules in the middle of each cell, and goes on without a step into every open neighbour', () => {
    for (const level of levels) {
      const groundAt = groundOf(level);
      level.open.forEach((_, cell) => {
        expect(groundAt(centreX(level.size, cell), centreZ(level.size, cell))).toBeCloseTo(level.heights[cell] * RELIEF.levelHeight);
        for (const side of SIDES) {
          if (!isOpen(level, cell, side)) continue;
          for (const across of [-0.9, 0, 0.9]) {
            const [before, after] = [-A_HAIR, A_HAIR].map((along) => groundAt(...besideEdge(level, cell, side, along, across)));
            expect(Math.abs(before - after)).toBeLessThan(0.02);
          }
        }
      });
    }
  });

  it('stays level at the mouth and at the foot of a slide, and goes on without a step under it', () => {
    expect(levels.flatMap(({ slides }) => slides).length).toBeGreaterThan(0);
    for (const level of levels) {
      const groundAt = groundOf(level);
      for (const { path } of level.slides) {
        const side = sideBetween(level.size, path[0], path[1]);
        const ends = [[path[0], side], [path[path.length - 1], ((side + 2) % 4) as Side]] as const;
        for (const [cell, towards] of ends) expect(groundAt(...besideEdge(level, cell, towards, -A_HAIR, 0))).toBeCloseTo(level.heights[cell] * RELIEF.levelHeight);
        for (const cell of path.slice(0, -1)) {
          const [before, after] = [-A_HAIR, A_HAIR].map((along) => groundAt(...besideEdge(level, cell, side, along, 0)));
          expect(Math.abs(before - after)).toBeLessThan(0.02);
        }
        expect(slopesOf(level).some(({ x, z }) => path.slice(0, -1).some((cell) => Math.hypot(x - besideEdge(level, cell, side, 0, 0)[0], z - besideEdge(level, cell, side, 0, 0)[1]) < 0.1))).toBe(false);
      }
    }
  });

  it('falls the two levels at once at the edge of a drop', () => {
    for (const level of levels) {
      const groundAt = groundOf(level);
      for (const { from, to } of level.drops) {
        const side = sideBetween(level.size, from, to);
        const [above, below] = [-A_HAIR, A_HAIR].map((along) => groundAt(...besideEdge(level, from, side, along, 0)));
        expect(above - below).toBeCloseTo(RELIEF.dropLevels * RELIEF.levelHeight, 1);
      }
    }
  });

  it('is level under the feet at each exit and gone where the landmarks stand', () => {
    for (const level of levels) {
      const groundAt = groundOf(level);
      for (const { cell, side } of level.exits) {
        const [inside, outside] = [-A_HAIR, A_HAIR].map((along) => groundAt(...besideEdge(level, cell, side, along, 0)));
        expect(outside).toBeCloseTo(inside, 2);
        expect(groundAt(...besideEdge(level, cell, side, 4.7, 0))).toBeCloseTo(0);
      }
    }
  });

  it('leans only along the slope and never across a drop', () => {
    const [level] = levels;
    const groundAt = groundOf(level);
    const { from, to } = level.drops[0];
    const [x, z] = besideEdge(level, from, sideBetween(level.size, from, to), -0.1, 0);
    const { alongX, alongZ } = lieOf(groundAt, x, z);
    expect(Math.hypot(alongX, alongZ)).toBeLessThan(0.3);
  });
});

describe('what stands on the ground', () => {
  it('never leaves a gap under a house', () => {
    for (const level of levels) {
      const groundAt = groundOf(level);
      for (const building of layTown(level, redes.town.coats)) {
        const { top, bottom } = footingOf(building, groundAt);
        for (const across of [-1, 0, 1]) {
          for (const along of [-1, 0, 1]) {
            const ground = groundAt(building.x + across * (building.width / 2 + 0.06), building.z + along * (building.depth / 2 + 0.06));
            expect(bottom).toBeLessThanOrEqual(ground + 1e-6);
          }
        }
        expect(top).toBeGreaterThanOrEqual(bottom);
      }
    }
  });

  it.each(SIDES)('leaves the edge of a drop open towards side %i, in walls and in houses', (side) => {
    const { level, whole, from } = levelWithDropTowards(side);
    const [x, z] = besideEdge(level, from, side, 0, 0);
    const wallsAt = (maze: Level): number => layWalls(maze).filter((piece) => Math.hypot(piece.x - x, piece.z - z) < 0.1).length;
    const housesAt = (maze: Level): number =>
      layTown(maze, redes.town.coats).filter((house) => Math.abs(house.x - x) < house.width / 2 && Math.abs(house.z - z) < house.depth / 2 + 0.05).length;
    expect([wallsAt(whole), wallsAt(level)]).toEqual([1, 0]);
    expect(housesAt(whole)).toBeGreaterThan(0);
    expect(housesAt(level)).toBe(0);
    expect(layWalls(whole)).toHaveLength(layWalls(level).length + 1);
  });

  it('hides from further away a wall that stands higher, but not from someone who stands as high as it', () => {
    const screen = { x: 0, z: 0, width: 2.6, depth: 0.6, back: 1.35 };
    const body = { x: 0, z: -1.5 };
    expect(hides(screen, body)).toBe(false);
    expect(hides({ ...screen, base: 0.6 }, body)).toBe(true);
    expect(hides({ ...screen, base: 0.6 }, { ...body, ground: 0.6 })).toBe(false);
    const lowering = new WallLowering([{ ...screen, base: 0.6 }], () => 0.6);
    lowering.update([body], 1);
    expect(lowering.dips[0]).toBe(0);
  });
});

describe('the marks on the ground', () => {
  it('lie on the ground of their own side of every wall and every drop', () => {
    for (const level of [...levels, generateLevel('easy', 15, 0, 'redes')]) {
      const groundAt = groundOf(level);
      const cells = Array.from(level.open.keys()).filter((cell) => !isSolid(level, cell));
      const marks = cells.flatMap((cell) => [1, 1.62].map((cellsWide) => ({ kind: 'path' as const, x: centreX(level.size, cell), z: centreZ(level.size, cell), width: MAZE.cell * cellsWide, depth: MAZE.cell * cellsWide, color: 0, when: 'overview' as const })));
      const place = new Decals(marks, groundAt).mesh.geometry.getAttribute('position');
      for (let first = 0; first < place.count; first += 3) {
        const [middleX, middleZ] = [0, 2].map((axis) => [0, 1, 2].reduce((sum, corner) => sum + place.getComponent(first + corner, axis), 0) / 3);
        for (let corner = first; corner < first + 3; corner++) {
          const towards = (at: number, middle: number): number => at + (middle - at) * 0.0002;
          expect(Math.abs(place.getY(corner) - groundAt(towards(place.getX(corner), middleX), towards(place.getZ(corner), middleZ)))).toBeLessThan(0.05);
        }
      }
    }
  });
});

describe('the slopes', () => {
  it('point uphill, one mark for each', () => {
    for (const level of levels) {
      const groundAt = groundOf(level);
      const slopes = slopesOf(level);
      const steps = Array.from(level.open.keys()).flatMap((cell) => SIDES.filter((side) => isOpen(level, cell, side) && level.heights[neighbour(level.size, cell, side)] > level.heights[cell]));
      expect(slopes).toHaveLength(steps.length);
      for (const { x, z, turn } of slopes) expect(groundAt(x - Math.sin(turn), z - Math.cos(turn))).toBeGreaterThan(groundAt(x + Math.sin(turn), z + Math.cos(turn)) + RELIEF.levelHeight / 2);
    }
    expect(slopesOf(generateLevel('normal', 5))).toEqual([]);
  });
});

describe('the silhouette', () => {
  it('shows the own player through what covers them, moves with them and is given back', () => {
    const level = levels[0];
    const players = new Players([{ role: 'suso' }, { role: 'pura' }], new MeshBasicMaterial(), level, new Vision());
    const bodies = players.group.children.filter((child) => child.children[0] instanceof SkinnedMesh).map((holder) => holder.children[0] as SkinnedMesh);
    const layersOf = (body: SkinnedMesh): SkinnedMesh[] => body.children.filter((child): child is SkinnedMesh => child instanceof SkinnedMesh);
    expect(bodies.map((body) => layersOf(body).length)).toEqual([2, 0]);
    const freed: unknown[] = [];
    for (const layer of layersOf(bodies[0])) {
      const material = layer.material as MeshBasicMaterial;
      expect([material.depthFunc, material.depthWrite, layer.skeleton, layer.morphTargetInfluences]).toEqual([GreaterDepth, false, bodies[0].skeleton, bodies[0].morphTargetInfluences]);
      expect(layer.renderOrder).toBeGreaterThan(COVERS_ORDER);
      expect(layer.renderOrder).toBeLessThan(bodies[0].renderOrder);
      material.addEventListener('dispose', () => freed.push(material));
    }
    players.dispose();
    expect(freed).toHaveLength(2);
  });
});

describe('the high street in front of whoever is at the foot of a drop', () => {
  it('leaves uncovered the silhouette, which only what covers the body can light', () => {
    const level = levels[0];
    const players = new Players([{ role: 'suso' }], new MeshBasicMaterial(), level, new Vision());
    const layers: MeshBasicMaterial[] = [];
    players.group.traverse((part) => {
      if (part instanceof SkinnedMesh && part.material.depthFunc === GreaterDepth) layers.push(part.material);
    });
    const floor = new Floor(level, redes.zones);
    const street = floor.mesh.material as MeshLambertMaterial;
    expect(layers.map(({ stencilWrite, stencilZPass, stencilRef }) => [stencilWrite, stencilZPass, stencilRef])).toEqual(layers.map(() => [true, ReplaceStencilOp, street.stencilRef]));
    expect(layers).toHaveLength(2);
    expect(street).toMatchObject({ stencilWrite: true, stencilFunc: NotEqualStencilFunc, stencilZPass: KeepStencilOp });
    expect(street.stencilRef).toBeGreaterThan(0);
    expect(floor.mesh.renderOrder).toBeGreaterThan(COVERS_ORDER + 1);
    players.dispose();
    floor.dispose();
  });
});

describe('the thread', () => {
  it('lies on the slope from end to end with few pieces', () => {
    for (const level of levels) {
      const groundAt = groundOf(level);
      level.open.forEach((_, cell) => {
        if (isSolid(level, cell)) return;
        for (const side of SIDES) {
          const beyond = neighbour(level.size, cell, side);
          if (!isOpen(level, cell, side) || level.heights[beyond] === level.heights[cell]) continue;
          const [from, to] = [cell, beyond].map((end) => [centreX(level.size, end) + 0.27, centreZ(level.size, end) + 0.27] as const);
          const spans = drape(from, to, groundAt);
          expect(spans.length).toBeLessThanOrEqual(MOST_SPANS);
          for (const [, [x, y, z]] of spans) expect(y).toBeCloseTo(groundAt(x, z), 1);
        }
      });
    }
  });

  it('hangs straight down over a drop', () => {
    const [level] = levels;
    const { from, to } = level.drops[0];
    const spans = drape([centreX(level.size, from), centreZ(level.size, from)], [centreX(level.size, to), centreZ(level.size, to)], groundOf(level));
    const hanging = spans.filter(([a, b]) => a[0] === b[0] && a[2] === b[2]);
    expect(hanging).toHaveLength(1);
    expect(Math.abs(hanging[0][0][1] - hanging[0][1][1])).toBeCloseTo(RELIEF.dropLevels * RELIEF.levelHeight);
  });

  it('is one single piece on level ground', () => {
    expect(drape([0, 0], [3.2, 0], () => 0)).toEqual([[[0, 0, 0], [3.2, 0, 0]]]);
  });
});

describe('a body that falls', () => {
  const seats = [{ character: 'suso', skill: null }] as const;

  it('comes down without a jerk at any refresh rate, even between two steps of the simulation', () => {
    const [level] = levels;
    const groundAt = groundOf(level);
    const { from, to } = level.drops[0];
    const side = sideBetween(level.size, from, to);
    const run = new MatchRun(level, { map: 'redes', difficulty: level.difficulty, seed: level.seed, round: 0, rules: { slaps: false, items: false }, seats: [...seats] });
    run.state.tick = 1000;
    const [x, z] = besideEdge(level, from, side, -0.6, 0);
    Object.assign(run.state.players[0], { x, z, mode: 'running', thread: [from] });
    run.input = { x: STEP_X[side] * 127, z: STEP_Z[side] * 127, jump: false, act: false, item: false };
    run.advance(1 / 60);
    let last = Infinity;
    let [highest, lowest] = [-Infinity, Infinity];
    for (let frame = 0; frame < 160; frame++) {
      run.advance(1 / 240);
      if (frame < 8) continue;
      const [me] = run.snapshot().places;
      const height = groundAt(me.x, me.z) + me.height;
      if (last !== Infinity) expect(last - height).toBeLessThan(0.12);
      [last, highest, lowest] = [height, Math.max(highest, height), Math.min(lowest, height)];
    }
    expect(highest - lowest).toBeGreaterThan(1);
  });

  it('starts down from where the jump had taken it, and lands on the ground', () => {
    const [level] = levels;
    const groundAt = groundOf(level);
    const { from, to } = level.drops[0];
    const side = sideBetween(level.size, from, to);
    const run = new MatchRun(level, { map: 'redes', difficulty: level.difficulty, seed: level.seed, round: 0, rules: { slaps: false, items: false }, seats: [...seats] });
    const [player] = run.state.players;
    run.state.tick = 1000;
    const [x, z] = besideEdge(level, from, side, -0.02, 0);
    Object.assign(player, { x, z, vx: STEP_X[side] * PLAYER.speed, vz: STEP_Z[side] * PLAYER.speed, mode: 'running', thread: [from], airTicks: PLAYER.jumpTicks / 2 });
    run.input = { x: STEP_X[side] * 127, z: STEP_Z[side] * 127, jump: false, act: false, item: false };
    const heightNow = (): number => groundAt(player.x, player.z) + placeOf(player, 0).height;
    let last = heightNow();
    expect(last - groundAt(player.x, player.z)).toBeCloseTo(PLAYER.jumpHeight);
    for (let tick = 0; tick <= RELIEF.fallTicks; tick++) {
      run.advance(1 / 60 + 1e-6);
      expect(Math.abs(heightNow() - last)).toBeLessThan(0.3);
      last = heightNow();
    }
    expect(player.fall).toBeNull();
    expect(placeOf(player, 0).height).toBe(0);
  });

  it('is pulled back up a drop by its thread little by little, without sinking into the ground', () => {
    for (const level of levels) {
      const groundAt = groundOf(level);
      for (const { from, to } of level.drops) {
        const run = new MatchRun(level, { map: 'redes', difficulty: level.difficulty, seed: level.seed, round: 0, rules: { slaps: false, items: false }, seats: [...seats] });
        const [player] = run.state.players;
        run.state.tick = 1000;
        Object.assign(player, { x: centreX(level.size, to), z: centreZ(level.size, to), mode: 'running', knot: from, thread: [from, to] });
        run.advance(1 / 60 + 1e-6);
        reel(level, run.state, 0, 'knot', null);
        let last = groundAt(player.x, player.z);
        while (player.mode === 'reeled') {
          run.advance(1 / 60 + 1e-6);
          const [me] = run.snapshot().places;
          const height = groundAt(me.x, me.z) + me.height;
          expect(me.height).toBeGreaterThan(-1e-6);
          expect(Math.abs(height - last)).toBeLessThan(0.3);
          last = height;
        }
        expect(last).toBeCloseTo(groundAt(player.x, player.z));
      }
    }
  });

  it('sinks in the stream and comes out onto the bank', () => {
    const [level] = levels;
    const run = new MatchRun(level, { map: 'redes', difficulty: level.difficulty, seed: level.seed, round: 0, rules: { slaps: false, items: false }, seats: [...seats] });
    const [player] = run.state.players;
    const heightAt = (ticksLeft: number): number => placeOf(Object.assign(player, { fall: { into: 'stream', ticksLeft, toX: 0, toZ: 0 } }), 0).height;
    expect(heightAt(STREAM.outTicks)).toBeLessThan(-0.2);
    expect(heightAt(STREAM.outTicks * 0.3)).toBeGreaterThan(0.1);
    expect(heightAt(0)).toBeCloseTo(0);
    expect(CLIFF).toBeGreaterThan(RELIEF.levelHeight / 2);
  });
});
