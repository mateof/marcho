import { BoxGeometry, type BufferGeometry, type Camera, Frustum, Group, InstancedBufferAttribute, InstancedMesh, type Material, Matrix4, MeshBasicMaterial, MeshDepthMaterial, Quaternion, Sphere, Vector3 } from 'three';
import { Owned } from '../core/Owned';
import { createToyMaterial, LOWEST_SHARE } from '../core/toyMaterial';
import type { WalledZones, WallShapes } from '../maps';
import { screenOf, type Standing, WallLowering } from './WallLowering';
import { type Footing, footingOf } from './footings';
import type { GroundAt } from './ground';
import { WALL, type WallPiece } from './wallLayout';

const UP = new Vector3(0, 1, 0);

const STEP = 0.8;
const PIECE_REACH = WALL.length / 2 + STEP * 2;
const SHADOW_REACH = WALL.height * 1.2;

export function batchWalls(pieces: readonly WallPiece[]): number[][] {
  const batches = new Map<string, number[]>();
  pieces.forEach(({ zone, shape, variant }, index) => {
    const key = [zone, shape === 'post' ? shape : variant].join(':');
    const batch = batches.get(key);
    if (batch) batch.push(index);
    else batches.set(key, [index]);
  });
  return [...batches.values()];
}

export interface Sight {
  x: number;
  z: number;
  reach: number;
  camera: Camera;
  tilt?: number;
}

class WallShadows {
  readonly mesh: InstancedMesh;
  private readonly dips: InstancedBufferAttribute;
  private readonly places: readonly Matrix4[];
  private count = 0;
  private readonly owned = new Owned();

  constructor(pieces: readonly WallPiece[], footings: readonly Footing[]) {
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
    this.places = pieces.map(({ x, z, along, shape }, index) => {
      const turn = new Quaternion().setFromAxisAngle(UP, along === 'z' ? Math.PI / 2 : 0);
      const length = shape === 'post' ? WALL.thickness * 0.7 : WALL.length + 0.1;
      return new Matrix4().compose(new Vector3(x, footings[index].top, z), turn, new Vector3(length, 1, 1));
    });
    mesh.customDepthMaterial = depth;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.onBeforeShadow = () => {
      mesh.count = this.count;
    };
    mesh.onAfterShadow = () => {
      mesh.count = 0;
    };
    this.mesh = mesh;
  }

  lay(members: readonly number[], dips: Float32Array): void {
    members.forEach((piece, index) => {
      this.mesh.setMatrixAt(index, this.places[piece]);
      this.dips.setX(index, dips[piece]);
    });
    this.count = members.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.dips.needsUpdate = true;
  }

  dispose(): void {
    this.owned.dispose();
  }
}

class WallPile {
  readonly mesh: InstancedMesh;
  private readonly dips: InstancedBufferAttribute;
  private readonly owned = new Owned();

  constructor(shape: BufferGeometry, material: Material, room: number) {
    const geometry = this.owned.keep(shape);
    this.dips = new InstancedBufferAttribute(new Float32Array(room), 1);
    geometry.setAttribute('dip', this.dips);
    this.mesh = this.owned.keep(new InstancedMesh(geometry, material, room));
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  lay(members: readonly number[], places: readonly Matrix4[], dips: Float32Array): void {
    members.forEach((piece, index) => {
      this.mesh.setMatrixAt(index, places[piece]);
      this.dips.setX(index, dips[piece]);
    });
    this.mesh.count = members.length;
    this.mesh.visible = members.length > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.dips.needsUpdate = true;
  }

  dispose(): void {
    this.owned.dispose();
  }
}

interface Batch {
  members: readonly number[];
  near: WallPile;
  far: WallPile;
}

export class WallView {
  readonly group = new Group();
  readonly footings: readonly Footing[];
  private readonly batches: Batch[] = [];
  private readonly owned = new Owned();
  private readonly lowering: WallLowering;
  private readonly shadows: WallShadows;
  private readonly places: readonly Matrix4[];
  private readonly frustum = new Frustum();
  private readonly laidFrom = new Vector3(Infinity, 0, 0);
  private readonly laidThrough = new Matrix4();
  private laid = { x: Infinity, z: Infinity, reach: 0 };

  constructor(
    private readonly pieces: readonly WallPiece[],
    zones: WalledZones,
    groundAt: GroundAt = () => 0,
  ) {
    this.footings = pieces.map((piece) => footingOf(screenOf(piece), groundAt));
    this.lowering = new WallLowering(
      pieces.map((piece, index) => ({ ...screenOf(piece), base: this.footings[index].top })),
      groundAt,
    );
    this.shadows = this.owned.keep(new WallShadows(pieces, this.footings));
    this.group.add(this.shadows.mesh);
    const material = this.owned.keep(createToyMaterial({ dips: true }));
    this.places = pieces.map(({ x, z, along }, index) => new Matrix4().makeRotationY(along === 'z' ? Math.PI / 2 : 0).setPosition(x, this.footings[index].top, z));
    const shapeOf = (shapes: WallShapes, { shape, variant }: WallPiece): BufferGeometry => (shape === 'post' ? shapes.post() : shapes.run(variant));
    for (const members of batchWalls(pieces)) {
      const [first] = members;
      const { near: detailed, far: simple } = zones[pieces[first].zone].walls;
      const [near, far] = [detailed, simple].map((shapes) => this.owned.keep(new WallPile(shapeOf(shapes, pieces[first]), material, members.length)));
      this.batches.push({ members, near, far });
      this.group.add(near.mesh, far.mesh);
    }
  }

  update(bodies: readonly Standing[], delta: number, sight: Sight): void {
    const lowered = this.lowering.update(bodies, delta, sight.tilt);
    if (lowered.length > 0 || this.hasMoved(sight)) this.lay(sight);
  }

  private hasMoved({ x, z, reach, camera }: Sight): boolean {
    return Math.hypot(x - this.laid.x, z - this.laid.z) > STEP || Math.abs(reach - this.laid.reach) > STEP || camera.position.distanceTo(this.laidFrom) > STEP || !camera.projectionMatrix.equals(this.laidThrough);
  }

  private lay({ x, z, reach, camera }: Sight): void {
    this.laid = { x, z, reach };
    this.laidFrom.copy(camera.position);
    this.laidThrough.copy(camera.projectionMatrix);
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const ball = new Sphere(new Vector3());
    const shading: number[] = [];
    for (const { members, near, far } of this.batches) {
      const close: number[] = [];
      const distant: number[] = [];
      for (const piece of members) {
        const place = this.pieces[piece];
        ball.center.set(place.x, this.footings[piece].top, place.z);
        ball.radius = PIECE_REACH + SHADOW_REACH;
        if (!this.frustum.intersectsSphere(ball)) continue;
        shading.push(piece);
        ball.radius = PIECE_REACH;
        if (!this.frustum.intersectsSphere(ball)) continue;
        (Math.hypot(place.x - x, place.z - z) < reach + PIECE_REACH ? close : distant).push(piece);
      }
      near.lay(close, this.places, this.lowering.dips);
      far.lay(distant, this.places, this.lowering.dips);
    }
    this.shadows.lay(shading, this.lowering.dips);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
