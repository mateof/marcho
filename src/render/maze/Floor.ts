import { BufferGeometry, Float32BufferAttribute, Mesh, MeshLambertMaterial } from 'three';
import { SIDES } from '../../sim/maze/grid';
import { centreX, centreZ } from '../../sim/space';
import { MAZE } from '../../sim/tuning';
import type { Level } from '../../sim/types';
import { hasPassage } from '../../sim/walls';
import { Owned } from '../core/Owned';
import { addVision } from '../core/toyMaterial';
import type { VisionUniforms } from '../core/Vision';
import { paintFloors } from './floorTextures';
import { quarterOfCell, QUARTERS } from './quarters';

const TILE = MAZE.cell * 2;
const CORNERS = [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]] as const;

const PAINT = `
#include <map_fragment>
vec3 ground = texture(floors, vec3(vPlace.xz / ${TILE.toFixed(1)}, vLayer)).rgb;
vec2 near = abs(vSpot);
vec4 gaps = vec4(1.0 - vSpot.x, 1.0 - vSpot.y, 1.0 + vSpot.x, 1.0 + vSpot.y) * ${(MAZE.cell / 2).toFixed(2)} - ${((MAZE.cell - MAZE.corridor) / 2).toFixed(2)};
vec4 shade = (1.0 - smoothstep(0.0, 0.62, gaps)) * vWalls;
float contact = max(max(shade.x, shade.z), max(shade.y * 0.7, shade.w));
float corner = 1.0 - smoothstep(0.0, 0.5, length(max(vec2(${(MAZE.corridor / 2).toFixed(2)}) - near * ${(MAZE.cell / 2).toFixed(2)}, 0.0)));
contact = max(contact, corner * vPosts);
diffuseColor.rgb = ground * mix(vec3(1.0), vec3(0.56, 0.46, 0.66), contact * 0.62);
`;

export class Floor {
  readonly mesh: Mesh;
  private readonly owned = new Owned();

  constructor(level: Level, vision: VisionUniforms) {
    const { size } = level;
    const half = MAZE.cell / 2;
    const positions: number[] = [];
    const spots: number[] = [];
    const layers: number[] = [];
    const walls: number[] = [];
    const posts: number[] = [];
    for (let cell = 0; cell < size * size; cell++) {
      const layer = QUARTERS.indexOf(quarterOfCell(level, cell));
      const closed = SIDES.map((side) => (hasPassage(level, cell, side) ? 0 : 1));
      const isEmpty = closed.every((side) => side === 0);
      for (const [x, z] of CORNERS) {
        positions.push(centreX(size, cell) + x * half, 0, centreZ(size, cell) + z * half);
        spots.push(x, z);
        layers.push(layer);
        walls.push(...closed);
        posts.push(isEmpty ? 0 : 1);
      }
    }
    const geometry = this.owned.keep(new BufferGeometry());
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(positions.map((_, index) => (index % 3 === 1 ? 1 : 0)), 3));
    geometry.setAttribute('spot', new Float32BufferAttribute(spots, 2));
    geometry.setAttribute('layer', new Float32BufferAttribute(layers, 1));
    geometry.setAttribute('walls', new Float32BufferAttribute(walls, 4));
    geometry.setAttribute('posts', new Float32BufferAttribute(posts, 1));
    const floors = this.owned.keep(paintFloors());
    const material = this.owned.keep(new MeshLambertMaterial());
    material.onBeforeCompile = (shader) => {
      addVision(shader, vision, 'remembered');
      shader.uniforms.floors = { value: floors };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec2 spot;\nattribute float layer;\nattribute vec4 walls;\nattribute float posts;\nvarying vec2 vSpot;\nflat varying float vLayer;\nflat varying vec4 vWalls;\nflat varying float vPosts;',
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = spot;\nvLayer = layer;\nvWalls = walls;\nvPosts = posts;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform mediump sampler2DArray floors;\nvarying vec2 vSpot;\nflat varying float vLayer;\nflat varying vec4 vWalls;\nflat varying float vPosts;',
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
