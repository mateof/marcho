import { BufferGeometry, Float32BufferAttribute, Mesh, MeshLambertMaterial } from 'three';
import { neighbour, SIDES, STEP_X, STEP_Z } from '../../sim/maze/grid';
import { centreX, centreZ } from '../../sim/space';
import { MAZE, RELIEF } from '../../sim/tuning';
import type { Level } from '../../sim/types';
import { hasPassage } from '../../sim/walls';
import { Owned } from '../core/Owned';
import type { ZoneLooks } from '../maps';
import { paintFloors } from './floorTextures';
import { groundOf, SHORE_FROM, SLOPE_FROM } from './ground';
import { channelOf } from './streams';
import { zoneOfCell } from './zones';

const TILE = MAZE.cell * 2;
const HALF = MAZE.cell / 2;
const CORNERS = [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] as const;
const JUST_INSIDE = 0.9998;
const WHOLE = [-HALF, HALF];
const STRAIGHT = [-HALF, -SLOPE_FROM, SLOPE_FROM, HALF];
const CURVED = [-HALF, -1.32, -1.04, -0.77, -SLOPE_FROM, SLOPE_FROM, 0.77, 1.04, 1.32, HALF];
const OPEN_GROUND = [0, 0, 0, 0];
const DOORSTEP = 0.05;
const TREAD = 0.1;

const PAINT = `
#include <map_fragment>
vec3 ground = texture(floors, vec3(vPlace.xz / ${TILE.toFixed(1)}, vLayer)).rgb;
vec2 near = abs(vSpot);
vec4 gaps = vec4(1.0 - vSpot.x, 1.0 - vSpot.y, 1.0 + vSpot.x, 1.0 + vSpot.y) * ${(MAZE.cell / 2).toFixed(2)} - ${((MAZE.cell - MAZE.corridor) / 2).toFixed(2)};
vec4 shade = (1.0 - smoothstep(0.0, 0.62, gaps)) * vWalls;
float contact = max(max(shade.x, shade.z), max(shade.y * 0.7, shade.w));
float corner = 1.0 - smoothstep(0.0, 0.5, length(max(vec2(${(MAZE.corridor / 2).toFixed(2)}) - near * ${(MAZE.cell / 2).toFixed(2)}, 0.0)));
contact = max(contact, corner * vPosts);
ground *= 1.0 + 0.06 * vPlace.y / ${RELIEF.levelHeight.toFixed(2)};
if (vSteep > 0.5) {
  float tread = fract(vPlace.y / ${TREAD.toFixed(3)});
  float soft = fwidth(vPlace.y) / ${TREAD.toFixed(3)};
  ground = mix(ground, vec3(1.0, 0.92, 0.77), 0.55 * smoothstep(0.62 - soft, 0.62 + soft, tread));
  ground *= mix(vec3(1.0), vec3(0.42, 0.34, 0.5), 0.8 * (1.0 - smoothstep(0.2 - soft, 0.2 + soft, tread)));
  vec4 kerbs = (1.0 - step(0.13, gaps)) * vWalls;
  ground = mix(ground, vec3(0.8, 0.76, 0.78), max(max(kerbs.x, kerbs.y), max(kerbs.z, kerbs.w)));
}
diffuseColor.rgb = ground * mix(vec3(1.0), vec3(0.56, 0.46, 0.66), contact * 0.62);
`;

function cutsOf({ size, heights }: Level, cell: number, closed: readonly number[]): { x: readonly number[]; z: readonly number[] } {
  const slopes = SIDES.map((side) => {
    const beyond = neighbour(size, cell, side);
    return closed[side] === 0 && beyond >= 0 && heights[beyond] !== heights[cell];
  });
  const [x, z] = [slopes[0] || slopes[2], slopes[1] || slopes[3]];
  if (x && z) return { x: CURVED, z: CURVED };
  return { x: x ? STRAIGHT : WHOLE, z: z ? STRAIGHT : WHOLE };
}

export class Floor {
  readonly mesh: Mesh;
  private readonly owned = new Owned();

  constructor(level: Level, zones: ZoneLooks) {
    const { size } = level;
    const groundAt = groundOf(level);
    const positions: number[] = [];
    const spots: number[] = [];
    const layers: number[] = [];
    const walls: number[] = [];
    const posts: number[] = [];
    for (let cell = 0; cell < size * size; cell++) {
      const layer = zoneOfCell(level, cell);
      const closed = SIDES.map((side) => (hasPassage(level, cell, side) ? 0 : 1));
      const isEmpty = closed.every((side) => side === 0);
      const [middleX, middleZ] = [centreX(size, cell), centreZ(size, cell)];
      const lay = (cutsX: readonly number[], cutsZ: readonly number[], shades: readonly number[] = closed, post = isEmpty ? 0 : 1, lift = 0): void => {
        for (let column = 1; column < cutsX.length; column++) {
          for (let row = 1; row < cutsZ.length; row++) {
            for (const [right, down] of CORNERS) {
              const [x, z] = [cutsX[column - 1 + right], cutsZ[row - 1 + down]];
              positions.push(middleX + x, groundAt(middleX + x * JUST_INSIDE, middleZ + z * JUST_INSIDE) + lift, middleZ + z);
              spots.push(x / HALF, z / HALF);
              layers.push(layer);
              walls.push(...shades);
              posts.push(post);
            }
          }
        }
      };
      const stream = level.streams.find((candidate) => candidate.cell === cell);
      if (stream) {
        const edge = channelOf(stream) / 2;
        for (const bank of [[-HALF, -edge], [edge, HALF]]) lay(stream.axis === 'x' ? bank : WHOLE, stream.axis === 'x' ? WHOLE : bank);
      } else {
        const cuts = cutsOf(level, cell, closed);
        lay(cuts.x, cuts.z);
      }
      const exit = level.heights[cell] === 0 ? undefined : level.exits.find((candidate) => candidate.cell === cell);
      if (!exit) continue;
      const outwards = (step: number): readonly number[] => (step === 0 ? WHOLE : [step * HALF, step * (HALF + SHORE_FROM)].sort((a, b) => a - b));
      lay(outwards(STEP_X[exit.side]), outwards(STEP_Z[exit.side]), OPEN_GROUND, 0, DOORSTEP);
    }
    const geometry = this.owned.keep(new BufferGeometry());
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    geometry.setAttribute('spot', new Float32BufferAttribute(spots, 2));
    geometry.setAttribute('layer', new Float32BufferAttribute(layers, 1));
    geometry.setAttribute('walls', new Float32BufferAttribute(walls, 4));
    geometry.setAttribute('posts', new Float32BufferAttribute(posts, 1));
    const floors = this.owned.keep(paintFloors(zones));
    const material = this.owned.keep(new MeshLambertMaterial());
    material.onBeforeCompile = (shader) => {
      shader.uniforms.floors = { value: floors };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec2 spot;\nattribute float layer;\nattribute vec4 walls;\nattribute float posts;\nflat varying float vSteep;\nvarying vec2 vSpot;\nflat varying float vLayer;\nflat varying vec4 vWalls;\nflat varying float vPosts;\nvarying vec3 vPlace;',
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSpot = spot;\nvLayer = layer;\nvWalls = walls;\nvPosts = posts;\nvSteep = 1.0 - step(0.9999, normal.y);');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform mediump sampler2DArray floors;\nflat varying float vSteep;\nvarying vec2 vSpot;\nflat varying float vLayer;\nflat varying vec4 vWalls;\nflat varying float vPosts;\nvarying vec3 vPlace;',
        )
        .replace('#include <map_fragment>', PAINT);
    };
    material.customProgramCacheKey = () => 'floor';
    this.mesh = new Mesh(geometry, material);
    this.mesh.receiveShadow = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
