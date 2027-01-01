import { type BufferGeometry, type InstancedMesh, MeshBasicMaterial, PerspectiveCamera } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lookOf, type TownMapLook, type WalledLook } from '../../src/render/maps';
import { footingOf } from '../../src/render/maze/footings';
import { groundOf } from '../../src/render/maze/ground';
import { Signpost } from '../../src/render/maze/Signpost';
import { type Building, HOUSE_SHAPES, isBeside, layTown } from '../../src/render/maze/town';
import { PLAIN_SHAPES, plainOf, TownView } from '../../src/render/maze/TownView';
import { WALL, layWalls } from '../../src/render/maze/wallLayout';
import { WallView } from '../../src/render/maze/WallView';
import { PLAYABLE_MAPS } from '../../src/sim/maps';
import { isSolid } from '../../src/sim/maze/blocks';
import { generateLevel } from '../../src/sim/maze/generate';
import { isPlaza, neighbour, opposite, SIDES, type Side, STEP_X, STEP_Z } from '../../src/sim/maze/grid';
import { centreX, centreZ } from '../../src/sim/space';
import { MAZE } from '../../src/sim/tuning';
import { DIFFICULTIES, type Level, type MapId } from '../../src/sim/types';
import { hasPassage } from '../../src/sim/walls';
import { stubCanvas } from '../support/blankCanvas';

beforeEach(stubCanvas);
afterEach(() => vi.unstubAllGlobals());

const SEEDS = [3, 5, 21];
const LOOKS = PLAYABLE_MAPS.map((map) => ({ map, look: lookOf(map) }));
const TOWNS = LOOKS.filter((entry): entry is { map: MapId; look: TownMapLook } => entry.look.town !== null);
const WALLED = LOOKS.filter((entry): entry is { map: MapId; look: WalledLook } => entry.look.town === null);
const RACE_BUDGET = 25000;
const OVERVIEW_BUDGET = 45000;
const MOST_PILES = { sameHousesEverywhere: 12, housesOfEachZone: 32 };
const BULGE = 0.1;
const ALONG_THE_SIDE = [-1.1, -0.6, 0, 0.6, 1.1];

const covers = ({ x, z, width, depth }: Building, atX: number, atZ: number, slack = 0): boolean => Math.abs(atX - x) <= width / 2 + slack && Math.abs(atZ - z) <= depth / 2 + slack;
const isUnderASlide = ({ slides }: Level, cell: number): boolean => slides.some(({ path }) => path.slice(1, -1).includes(cell));
const isWayThrough = (level: Level, cell: number, side: Side): boolean => {
  const next = neighbour(level.size, cell, side);
  return hasPassage(level, cell, side) || (next >= 0 && hasPassage(level, next, opposite(side)));
};
const isBlock = ({ shape }: Building): boolean => shape === 'deep' || shape === 'manor';
const weight = (geometry: BufferGeometry): number => geometry.getAttribute('position').count / 3;
const outline = (buildings: readonly Building[]): string => buildings.map(({ x, z, coat, shape }) => [x.toFixed(1), z.toFixed(1), coat, shape].join()).join(' ');

function pictureOf(level: Level, town: TownMapLook['town'], height: number, player = { x: 0, z: 0 }): { triangles: number; piles: number; detailed: number; group: TownView['group']; view: TownView } {
  const view = new TownView(layTown(level, town.coats), town, groundOf(level));
  const camera = new PerspectiveCamera(30, 1.6, 1, 900);
  camera.position.set(player.x, height, player.z + height * 0.62);
  camera.lookAt(player.x, 0, player.z);
  view.update([], 1 / 60, { ...player, reach: 60, tilt: 1, camera } as Parameters<TownView['update']>[2]);
  const piles = (view.group.children.slice(1) as InstancedMesh[]).filter(({ count }) => count > 0);
  const plainWeights = new Set(town.styles.flatMap((style) => PLAIN_SHAPES.map((shape) => weight(style[shape].build()))));
  const detailedPiles = piles.filter(({ geometry }) => !plainWeights.has(weight(geometry)));
  return { triangles: piles.reduce((sum, { geometry, count }) => sum + weight(geometry) * count, 0), piles: piles.length, detailed: detailedPiles.reduce((sum, { count }) => sum + count, 0), group: view.group, view };
}

describe.each(WALLED)('the signpost of $map', ({ map, look }) => {
  it.each(DIFFICULTIES)('stays on the nearest post on %s', (difficulty) => {
    const level = generateLevel(difficulty, 5, 0, map);
    const walls = layWalls(level);
    const footings = new WallView(walls, look.zones, groundOf(level)).footings;
    const { x, y, z } = new Signpost(level, walls, footings, new MeshBasicMaterial()).group.position;
    const away = walls.filter((piece) => piece.shape === 'post' && piece.x < 0 && piece.z < 0).map((piece) => Math.hypot(piece.x, piece.z));
    expect(x).toBeLessThan(0);
    expect(Math.hypot(x, z)).toBe(Math.min(...away));
    expect(y).toBeCloseTo(WALL.height * 0.8);
  });
});

describe.each(TOWNS)('the town of $map', ({ map, look }) => {
  const { coats, styles } = look.town;

  describe.each(DIFFICULTIES)('on %s', (difficulty) => {
    const towns = SEEDS.map((seed) => {
      const level = generateLevel(difficulty, seed, 0, map);
      return { level, buildings: layTown(level, coats) };
    });

    it('never paints two houses in a row with the same colour', () => {
      for (const { buildings } of towns) {
        const twins = buildings.flatMap((one, index) => buildings.slice(index + 1).filter((other) => one.coat === other.coat && one.zone === other.zone && isBeside(one, other)));
        expect(twins).toEqual([]);
      }
    });

    it('fills every solid cell with a building, but for those under a slide, and leaves every street free', () => {
      for (const { level, buildings } of towns) {
        const inside = MAZE.corridor / 2 - BULGE;
        const blocks = buildings.filter(isBlock);
        const wrong = Array.from(level.open, (_, cell) => cell).filter((cell) => {
          const [x, z] = [centreX(level.size, cell), centreZ(level.size, cell)];
          if (isSolid(level, cell) && !isUnderASlide(level, cell)) return !blocks.some((building) => covers(building, x, z, 0.01));
          return buildings.some((building) => Math.abs(building.x - x) < inside + building.width / 2 && Math.abs(building.z - z) < inside + building.depth / 2);
        });
        expect(wrong).toEqual([]);
      }
    });

    it('has houses all along every closed side of a street and none in the way through, not even at the foot of a drop', () => {
      for (const { level, buildings } of towns) {
        const wrong = Array.from(level.open, (_, cell) => cell).filter((cell) => !isSolid(level, cell)).flatMap((cell) =>
          SIDES.filter((side) => {
            const [x, z] = [centreX(level.size, cell) + (STEP_X[side] * MAZE.cell) / 2, centreZ(level.size, cell) + (STEP_Z[side] * MAZE.cell) / 2];
            const isBuilt = ALONG_THE_SIDE.map((along) => buildings.some((building) => covers(building, x + STEP_Z[side] * along, z + STEP_X[side] * along, 0.01)));
            return isBuilt.some((built) => built === isWayThrough(level, cell, side));
          }).map((side) => `${cell} ${side}`),
        );
        expect(wrong).toEqual([]);
      }
    });

    it('leaves out the wall pieces that a building already covers', () => {
      for (const { buildings } of towns) {
        const blocks = buildings.filter(isBlock);
        const buried = buildings.filter((piece) => !isBlock(piece) && blocks.some((block) => covers(block, piece.x, piece.z, -0.05)));
        expect(buried).toEqual([]);
      }
    });

    it('keeps the plaza open', () => {
      for (const { level } of towns) expect(Array.from(level.open, (_, cell) => cell).filter((cell) => isPlaza(level.size, cell) && isSolid(level, cell))).toEqual([]);
    });

    it('is another town with another seed and the same one with the same seed', () => {
      expect(new Set(towns.map(({ buildings }) => outline(buildings))).size).toBe(SEEDS.length);
      const [{ level, buildings }] = towns;
      expect(outline(layTown(level, coats))).toBe(outline(buildings));
    });

    it.each([
      ['the race', 46, RACE_BUDGET],
      ['the lookout', 90, RACE_BUDGET],
      ['the overview before the start, where it is seen whole', 400, OVERVIEW_BUDGET],
    ] as const)('stays inside its budget in %s', (_, height, budget) => {
      const most = new Set(styles).size === 1 ? MOST_PILES.sameHousesEverywhere : MOST_PILES.housesOfEachZone;
      for (const { level } of towns) {
        const { triangles, piles, view } = pictureOf(level, look.town, height);
        expect(triangles).toBeLessThanOrEqual(budget);
        expect(piles + 2).toBeLessThanOrEqual(most);
        view.dispose();
      }
    });

    it('stands on a low house, never in a tall block', () => {
      for (const seed of [2, 5, 8, 10, 15, 18, 21, 24]) {
        const level = generateLevel(difficulty, seed, 0, map);
        const buildings = layTown(level, coats);
        const footings = buildings.map((building) => footingOf(building, groundOf(level)));
        const { x, y, z } = new Signpost(level, layWalls(level), footings, new MeshBasicMaterial()).group.position;
        const under = buildings.filter((building) => covers(building, x, z, 0.01));
        expect(under.length, `seed ${seed}`).toBeGreaterThan(0);
        expect(buildings.filter((building) => isBlock(building) && covers(building, x, z, 0.5)), `seed ${seed}`).toEqual([]);
        expect(y, `seed ${seed}`).toBeCloseTo(Math.max(...under.map((building) => footings[buildings.indexOf(building)].top)) + WALL.height * 0.8);
      }
    });
  });

  it('draws the houses around the player in detail and none that is out of the picture', () => {
    const level = generateLevel('hard', 5, 0, map);
    const near = pictureOf(level, look.town, 46);
    const all = layTown(level, coats).length;
    expect(near.detailed).toBeGreaterThan(20);
    expect((near.group.children.slice(1) as InstancedMesh[]).reduce((sum, { count }) => sum + count, 0)).toBeLessThan(all);
    near.view.dispose();
  });

  it('has a lighter model for the distance that keeps the size of the house', () => {
    for (const style of styles) for (const shape of HOUSE_SHAPES) expect(weight(style[plainOf(shape)].build()), shape).toBeLessThan(weight(style[shape].build()));
  });

  it('builds each zone with its own style, and draws once the models that several share', () => {
    const level = generateLevel('normal', 5, 0, map);
    const [style] = styles;
    const other = { ...style, side: { ...style.side } };
    const buildings = layTown(level, coats);
    const piles = (own: TownMapLook['town']['styles']): InstancedMesh[] => {
      const view = new TownView(buildings, { ...look.town, styles: own }, groundOf(level));
      view.dispose();
      return view.group.children.slice(1) as InstancedMesh[];
    };
    const shared = piles([style, style, style, style]);
    const split = piles([style, other, style, style]);
    expect(split).toHaveLength(shared.length + 1);
    const room = (meshes: readonly InstancedMesh[]): number => meshes.reduce((sum, { instanceMatrix }) => sum + instanceMatrix.count, 0);
    expect(room(split)).toBe(room(shared));
  });

  it('reads the rows that run north as one wall: no yard or house stands much lower than the next', () => {
    const sides = SEEDS.flatMap((seed) => layTown(generateLevel('normal', seed, 0, map), coats));
    expect(sides.filter(({ shape }) => shape === 'yard').length).toBeGreaterThan(10);
    const heights = sides.filter(({ shape }) => shape === 'side').map(({ height }) => height);
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.25);
    expect(Math.min(...sides.filter(({ shape }) => shape === 'yard').map(({ height }) => height))).toBeGreaterThanOrEqual(Math.min(...heights));
  });

  it('lowers only the house that hides somebody, and shrinks it with its roof on', () => {
    const level = generateLevel('normal', 5, 0, map);
    const buildings = layTown(level, coats);
    const groundAt = groundOf(level);
    const isLevelBehind = (building: Building): boolean => groundAt(building.x, building.z - building.depth / 2 - 0.8) <= footingOf(building, groundAt).top;
    const hiding = buildings.find((building) => building.shape === 'deep' && Math.abs(building.z) < 20 && isLevelBehind(building))!;
    const view = new TownView(buildings, look.town, groundAt);
    const camera = new PerspectiveCamera(30, 1.6, 1, 900);
    camera.position.set(hiding.x, 46, hiding.z + 28);
    camera.lookAt(hiding.x, 0, hiding.z);
    const body = { x: hiding.x, z: hiding.z - hiding.depth / 2 - 0.8, reach: 0.5 };
    for (let frame = 0; frame < 90; frame++) view.update([body], 1 / 30, { x: body.x, z: body.z, reach: 60, tilt: (58 * Math.PI) / 180, camera } as Parameters<TownView['update']>[2]);
    const piles = view.group.children.slice(1) as InstancedMesh[];
    const folds = piles.flatMap(({ geometry, count }) => Array.from({ length: count }, (_, index) => geometry.getAttribute('fold').getX(index)));
    const folded = folds.filter((fold) => fold > 0.9);
    expect(folded.length).toBeGreaterThan(0);
    expect(folded.length).toBeLessThan(8);
    const shrunk = piles.flatMap(({ geometry, count }) => {
      const fold = geometry.getAttribute('fold');
      return Array.from({ length: count }, (_, index) => fold.getX(index) > 0.9 && fold.getY(index) < 0);
    });
    expect(shrunk).toContain(true);
    view.dispose();
  });
});
