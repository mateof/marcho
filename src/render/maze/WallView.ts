import { BoxGeometry, BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, MeshDepthMaterial, Quaternion, Vector3 } from 'three';
import { Owned } from '../core/Owned';
import { createToyMaterial, LOWEST_SHARE } from '../core/toyMaterial';
import type { VisionUniforms } from '../core/Vision';
import { MAZE } from '../../sim/tuning';
import { type Standing, WallLowering } from './WallLowering';
import { WALL, type WallPiece } from './wallLayout';
import { WALL_SHAPES } from './walls/index';

const CHUNK = MAZE.cell * 8;
const UP = new Vector3(0, 1, 0);

interface Slot {
  dips: InstancedBufferAttribute;
  index: number;
}

export function batchWalls(pieces: readonly WallPiece[]): number[][] {
  const batches = new Map<string, number[]>();
  pieces.forEach(({ x, z, quarter, shape, variant }, index) => {
    const key = [Math.floor(x / CHUNK), Math.floor(z / CHUNK), quarter, shape === 'post' ? shape : variant].join(':');
    const batch = batches.get(key);
    if (batch) batch.push(index);
    else batches.set(key, [index]);
  });
  return [...batches.values()];
}

class WallShadows {
  readonly mesh: InstancedMesh;
  readonly dips: InstancedBufferAttribute;
  private readonly owned = new Owned();

  constructor(pieces: readonly WallPiece[]) {
    const height = WALL.height * 0.9;
    const box = this.owned.keep(new BoxGeometry(1, height, WALL.thickness * 0.7).translate(0, height / 2, 0));
    this.dips = new InstancedBufferAttribute(new Float32Array(pieces.length), 1);
    box.setAttribute('dip', this.dips);
    const mesh = this.owned.keep(new InstancedMesh(box, this.owned.keep(new MeshBasicMaterial()), pieces.length));
    const depth = this.owned.keep(new MeshDepthMaterial());
    depth.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float dip;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.y *= mix(1.0, ${LOWEST_SHARE.toFixed(2)}, dip);`);
    };
    const matrix = new Matrix4();
    pieces.forEach(({ x, z, along, shape }, index) => {
      const turn = new Quaternion().setFromAxisAngle(UP, along === 'z' ? Math.PI / 2 : 0);
      const length = shape === 'post' ? WALL.thickness * 0.7 : WALL.length + 0.1;
      mesh.setMatrixAt(index, matrix.compose(new Vector3(x, 0, z), turn, new Vector3(length, 1, 1)));
    });
    mesh.customDepthMaterial = depth;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.onBeforeShadow = () => {
      mesh.count = pieces.length;
    };
    mesh.onAfterShadow = () => {
      mesh.count = 0;
    };
    this.mesh = mesh;
  }

  dispose(): void {
    this.owned.dispose();
  }
}

export class WallView {
  readonly group = new Group();
  private readonly owned = new Owned();
  private readonly lowering: WallLowering;
  private readonly slots: Slot[] = [];
  private readonly shadows: WallShadows;

  constructor(pieces: readonly WallPiece[], vision: VisionUniforms) {
    this.lowering = new WallLowering(pieces);
    this.shadows = this.owned.keep(new WallShadows(pieces));
    this.group.add(this.shadows.mesh);
    const material = this.owned.keep(createToyMaterial(vision, { reach: 'remembered', dips: true }));
    const matrix = new Matrix4();
    const shapes = new Map<string, BufferGeometry>();
    for (const batch of batchWalls(pieces)) {
      const { quarter, shape, variant } = pieces[batch[0]];
      const name = `${quarter}:${shape === 'post' ? shape : variant}`;
      const known = shapes.get(name) ?? this.owned.keep(shape === 'post' ? WALL_SHAPES[quarter].post() : WALL_SHAPES[quarter].run(variant));
      shapes.set(name, known);
      const geometry = this.owned.keep(new BufferGeometry());
      for (const [attribute, values] of Object.entries(known.attributes)) geometry.setAttribute(attribute, values);
      const dips = new InstancedBufferAttribute(new Float32Array(batch.length), 1);
      geometry.setAttribute('dip', dips);
      const mesh = this.owned.keep(new InstancedMesh(geometry, material, batch.length));
      batch.forEach((piece, index) => {
        const { x, z, along } = pieces[piece];
        const turn = new Quaternion().setFromAxisAngle(UP, along === 'z' ? Math.PI / 2 : 0);
        mesh.setMatrixAt(index, matrix.compose(new Vector3(x, 0, z), turn, new Vector3(1, 1, 1)));
        this.slots[piece] = { dips, index };
      });
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    }
  }

  update(bodies: readonly Standing[], delta: number): void {
    for (const piece of this.lowering.update(bodies, delta)) {
      const { dips, index } = this.slots[piece];
      dips.setX(index, this.lowering.dips[piece]);
      dips.needsUpdate = true;
      this.shadows.dips.setX(piece, this.lowering.dips[piece]);
      this.shadows.dips.needsUpdate = true;
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
