import { BoxGeometry, type BufferGeometry, Color, Frustum, Group, InstancedBufferAttribute, InstancedMesh, type Material, Matrix4, MeshBasicMaterial, Sphere, Vector3 } from 'three';
import { Owned } from '../core/Owned';
import { createToyMaterial } from '../core/toyMaterial';
import { type Footing, footingOf } from './footings';
import type { GroundAt } from './ground';
import { type Building, HOUSE_SHAPES, type HouseShape } from './town';
import { type Standing, WallLowering } from './WallLowering';
import type { Sight } from './WallView';

const STEP = 0.8;
const EAVES = 0.3;
const SHADOW_REACH = 2.4;
const MOST_TRIANGLES = 24000;
const SHADOW_TRIANGLES = 12;
const SHADED_SHARE = 0.88;

export const PLAIN_SHAPES = ['plain', 'plainSide', 'plainBlock'] as const;
export type PlainShape = (typeof PLAIN_SHAPES)[number];

export interface HouseModel {
  size: { width: number; depth: number; height: number };
  back: number;
  lid: number;
  shrinks: boolean;
  build(): BufferGeometry;
}

export interface TownLook {
  coats: readonly (readonly number[])[];
  roofs: readonly number[];
  models: Record<HouseShape | PlainShape, HouseModel>;
}

export const plainOf = (shape: HouseShape): PlainShape => {
  if (shape === 'deep' || shape === 'manor') return 'plainBlock';
  return shape === 'side' || shape === 'yard' ? 'plainSide' : 'plain';
};

const shrunkTo = ({ lid, back }: HouseModel): number => lid / back;

const trianglesOf = (geometry: BufferGeometry): number => geometry.getAttribute('position').count / 3;

interface Painted {
  coat: Color;
  tiles: Color;
}

class HousePile {
  readonly mesh: InstancedMesh;
  readonly triangles: number;
  private readonly owned = new Owned();
  private readonly coats: InstancedBufferAttribute;
  private readonly tiles: InstancedBufferAttribute;
  private readonly folds: InstancedBufferAttribute;

  constructor(
    private readonly model: HouseModel,
    material: Material,
    room: number,
  ) {
    const geometry = this.owned.keep(model.build());
    this.triangles = trianglesOf(geometry);
    this.coats = new InstancedBufferAttribute(new Float32Array(room * 3), 3);
    this.tiles = new InstancedBufferAttribute(new Float32Array(room * 3), 3);
    this.folds = new InstancedBufferAttribute(new Float32Array(room * 2), 2);
    geometry.setAttribute('coat', this.coats);
    geometry.setAttribute('tiles', this.tiles);
    geometry.setAttribute('fold', this.folds);
    this.mesh = this.owned.keep(new InstancedMesh(geometry, material, room));
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  lay(members: readonly number[], buildings: readonly Building[], paints: readonly Painted[], dips: Float32Array, footings: readonly Footing[]): void {
    const { size, lid, shrinks } = this.model;
    const place = new Matrix4();
    members.forEach((member, index) => {
      const { x, z, width, depth, height } = buildings[member];
      const tall = height / size.height;
      this.mesh.setMatrixAt(index, place.makeScale(width / size.width, tall, depth / size.depth).setPosition(x, footings[member].top, z));
      paints[member].coat.toArray(this.coats.array, index * 3);
      paints[member].tiles.toArray(this.tiles.array, index * 3);
      this.folds.setXY(index, dips[member], shrinks ? -shrunkTo(this.model) : lid / tall);
    });
    this.mesh.count = members.length;
    this.mesh.visible = members.length > 0;
    for (const attribute of [this.mesh.instanceMatrix, this.coats, this.tiles, this.folds]) attribute.needsUpdate = true;
  }

  dispose(): void {
    this.owned.dispose();
  }
}

class TownShadows {
  readonly mesh: InstancedMesh;
  private readonly owned = new Owned();
  private count = 0;

  constructor(
    private readonly buildings: readonly Building[],
    private readonly models: TownLook['models'],
    private readonly footings: readonly Footing[],
  ) {
    const box = this.owned.keep(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
    const mesh = this.owned.keep(new InstancedMesh(box, this.owned.keep(new MeshBasicMaterial()), buildings.length));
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
    const place = new Matrix4();
    members.forEach((member, index) => {
      const { x, z, width, depth, height, shape } = this.buildings[member];
      const { size, back, lid, shrinks } = this.models[shape];
      const eaves = ((back + size.height) / 2) * (height / size.height) * SHADED_SHARE;
      const lowered = shrinks ? eaves * shrunkTo(this.models[shape]) : Math.min(eaves, lid);
      const tall = eaves + (lowered - eaves) * dips[member];
      this.mesh.setMatrixAt(index, place.makeScale(width * SHADED_SHARE, tall, depth * SHADED_SHARE).setPosition(x, this.footings[member].top, z));
    });
    this.count = members.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.owned.dispose();
  }
}

export class TownView {
  readonly group = new Group();
  readonly footings: readonly Footing[];
  private readonly owned = new Owned();
  private readonly near = new Map<HouseShape, HousePile>();
  private readonly far = new Map<PlainShape, HousePile>();
  private readonly shadows: TownShadows;
  private readonly lowering: WallLowering;
  private readonly paints: readonly Painted[];
  private readonly frustum = new Frustum();
  private readonly laidFrom = new Vector3(Infinity, 0, 0);
  private readonly laidThrough = new Matrix4();
  private laid = { x: Infinity, z: Infinity, reach: 0 };

  constructor(
    private readonly buildings: readonly Building[],
    { roofs, models }: TownLook,
    groundAt: GroundAt,
  ) {
    this.footings = buildings.map((building) => footingOf(building, groundAt));
    const material = this.owned.keep(createToyMaterial({ isTown: true }));
    this.lowering = new WallLowering(
      buildings.map(({ x, z, width, depth, height, shape }, index) => ({ x, z, width, depth, back: (models[shape].back * height) / models[shape].size.height, base: this.footings[index].top })),
      groundAt,
    );
    this.paints = buildings.map(({ coat, zone, shade }) => ({ coat: new Color(coat), tiles: new Color(roofs[zone]).multiplyScalar(shade) }));
    this.shadows = this.owned.keep(new TownShadows(buildings, models, this.footings));
    this.group.add(this.shadows.mesh);
    for (const shape of HOUSE_SHAPES) {
      const room = buildings.filter((building) => building.shape === shape).length;
      if (room > 0) this.near.set(shape, this.owned.keep(new HousePile(models[shape], material, room)));
    }
    for (const plain of PLAIN_SHAPES) {
      const room = buildings.filter(({ shape }) => plainOf(shape) === plain).length;
      if (room > 0) this.far.set(plain, this.owned.keep(new HousePile(models[plain], material, room)));
    }
    for (const { mesh } of [...this.near.values(), ...this.far.values()]) this.group.add(mesh);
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
    const seen: { member: number; away: number }[] = [];
    this.buildings.forEach((building, member) => {
      ball.center.set(building.x, this.footings[member].top + building.height / 2, building.z);
      const reachOut = Math.hypot(building.width, building.depth, building.height) / 2 + EAVES + STEP * 2;
      ball.radius = reachOut + SHADOW_REACH;
      if (!this.frustum.intersectsSphere(ball)) return;
      shading.push(member);
      ball.radius = reachOut;
      if (this.frustum.intersectsSphere(ball)) seen.push({ member, away: Math.hypot(building.x - x, building.z - z) });
    });
    seen.sort((one, other) => one.away - other.away);
    const close = new Map<HouseShape, number[]>();
    const distant = new Map<PlainShape, number[]>();
    const plainWeight = ({ shape }: Building): number => this.far.get(plainOf(shape))!.triangles;
    let left = MOST_TRIANGLES - shading.length * SHADOW_TRIANGLES - seen.reduce((sum, { member }) => sum + plainWeight(this.buildings[member]), 0);
    for (const { member, away } of seen) {
      const { shape } = this.buildings[member];
      left -= this.near.get(shape)!.triangles - plainWeight(this.buildings[member]);
      const isDetailed = left >= 0 && away < reach;
      const piles: Map<HouseShape | PlainShape, number[]> = isDetailed ? close : distant;
      const key = isDetailed ? shape : plainOf(shape);
      const pile = piles.get(key);
      if (pile) pile.push(member);
      else piles.set(key, [member]);
    }
    const { dips } = this.lowering;
    for (const [shape, pile] of this.near) pile.lay(close.get(shape) ?? [], this.buildings, this.paints, dips, this.footings);
    for (const [shape, pile] of this.far) pile.lay(distant.get(shape) ?? [], this.buildings, this.paints, dips, this.footings);
    this.shadows.lay(shading, dips);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
