import { BoxGeometry, type BufferGeometry, Color, Frustum, Group, InstancedBufferAttribute, InstancedMesh, type Material, Matrix4, MeshBasicMaterial, Sphere, Vector3 } from 'three';
import { Owned } from '../core/Owned';
import { createToyMaterial } from '../core/toyMaterial';
import type { FourOf } from '../maps';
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
  others?: readonly HouseModel[];
}

export type HouseStyle = Record<HouseShape | PlainShape, HouseModel>;

export interface TownLook {
  coats: readonly (readonly number[])[];
  roofs: readonly number[];
  styles: FourOf<HouseStyle>;
}

export const plainOf = (shape: HouseShape): PlainShape => {
  if (shape === 'deep' || shape === 'manor') return 'plainBlock';
  return shape === 'side' || shape === 'yard' ? 'plainSide' : 'plain';
};

export const variantsOf = (model: HouseModel): readonly HouseModel[] => [model, ...(model.others ?? [])];

function modelOf(styles: TownLook['styles'], { zone, shape, pick }: Building): HouseModel {
  const variants = variantsOf(styles[zone][shape]);
  return variants[Math.floor(pick * variants.length)];
}

const plainModelOf = (styles: TownLook['styles'], { zone, shape }: Building): HouseModel => styles[zone][plainOf(shape)];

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
    private readonly styles: TownLook['styles'],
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
      const { x, z, width, depth, height } = this.buildings[member];
      const model = modelOf(this.styles, this.buildings[member]);
      const { size, back, lid, shrinks } = model;
      const eaves = ((back + size.height) / 2) * (height / size.height) * SHADED_SHARE;
      const lowered = shrinks ? eaves * shrunkTo(model) : Math.min(eaves, lid);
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
  private readonly piles = new Map<HouseModel, HousePile>();
  private readonly styles: TownLook['styles'];
  private readonly shadows: TownShadows;
  private readonly lowering: WallLowering;
  private readonly paints: readonly Painted[];
  private readonly frustum = new Frustum();
  private readonly laidFrom = new Vector3(Infinity, 0, 0);
  private readonly laidThrough = new Matrix4();
  private laid = { x: Infinity, z: Infinity, reach: 0 };

  constructor(
    private readonly buildings: readonly Building[],
    { roofs, styles }: TownLook,
    groundAt: GroundAt,
  ) {
    this.styles = styles;
    this.footings = buildings.map((building) => footingOf(building, groundAt));
    const material = this.owned.keep(createToyMaterial({ isTown: true }));
    this.lowering = new WallLowering(
      buildings.map((building, index) => {
        const { x, z, width, depth, height } = building;
        const { back, size } = modelOf(styles, building);
        return { x, z, width, depth, back: (back * height) / size.height, base: this.footings[index].top };
      }),
      groundAt,
    );
    this.paints = buildings.map(({ coat, zone, shade }) => ({ coat: new Color(coat), tiles: new Color(roofs[zone]).multiplyScalar(shade) }));
    this.shadows = this.owned.keep(new TownShadows(buildings, styles, this.footings));
    this.group.add(this.shadows.mesh);
    for (const shape of [...HOUSE_SHAPES, ...PLAIN_SHAPES]) {
      for (const model of new Set(styles.flatMap((style) => variantsOf(style[shape])))) {
        const room = buildings.filter((building) => modelOf(styles, building) === model || plainModelOf(styles, building) === model).length;
        if (room > 0 && !this.piles.has(model)) this.piles.set(model, this.owned.keep(new HousePile(model, material, room)));
      }
    }
    for (const { mesh } of this.piles.values()) this.group.add(mesh);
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
    const laid = new Map<HouseModel, number[]>();
    const weightOf = (model: HouseModel): number => this.piles.get(model)!.triangles;
    const plainWeight = (building: Building): number => weightOf(plainModelOf(this.styles, building));
    let left = MOST_TRIANGLES - shading.length * SHADOW_TRIANGLES - seen.reduce((sum, { member }) => sum + plainWeight(this.buildings[member]), 0);
    for (const { member, away } of seen) {
      const building = this.buildings[member];
      left -= weightOf(modelOf(this.styles, building)) - plainWeight(building);
      const model = (left >= 0 && away < reach ? modelOf : plainModelOf)(this.styles, building);
      const pile = laid.get(model);
      if (pile) pile.push(member);
      else laid.set(model, [member]);
    }
    const { dips } = this.lowering;
    for (const [model, pile] of this.piles) pile.lay(laid.get(model) ?? [], this.buildings, this.paints, dips, this.footings);
    this.shadows.lay(shading, dips);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
