import { Group, InstancedMesh, type Material, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { centreX, centreZ } from '../../sim/space';
import type { Carried, Level, MatchState } from '../../sim/types';
import { BODY_ROOM, type Vision } from '../core/Vision';
import { Owned } from '../core/Owned';
import { ShapeBuilder } from '../core/ShapeBuilder';
import type { Place } from '../actors/Players';
import { type GroundAt, groundOf } from '../maze/ground';

const FLIGHT = 0.28;

function chestnut(shape: ShapeBuilder, x: number, y: number, z: number, size: number, turn: number): void {
  shape.ball(size, 0x8a3f22, { at: [x, y, z], turn: [0, turn, 0.2], scale: [1, 0.92, 0.8] }, 9, 6);
  shape.ball(size * 0.62, 0xe3b27a, { at: [x, y - size * 0.42, z], turn: [0, turn, 0], scale: [1.1, 0.7, 0.98] }, 7, 4);
  shape.cone(size * 0.24, size * 0.5, 5, 0x5b2817, { at: [x, y + size * 0.95, z] });
}

export class Pickups {
  readonly group = new Group();
  private readonly owned = new Owned();
  private readonly baskets: InstancedMesh;
  private readonly carried: InstancedMesh;
  private readonly loaves: InstancedMesh;
  private readonly thrown: Mesh;
  private readonly groundAt: GroundAt;
  private readonly lastCarried: Carried[];
  private flight: { from: Vector3; to: Vector3; seconds: number; land: () => void } | null = null;

  constructor(
    private readonly level: Level,
    players: number,
    material: Material,
    private readonly vision: Vision,
    private readonly own = 0,
  ) {
    this.groundAt = groundOf(level);
    const basket = new ShapeBuilder()
      .cylinder(0.62, 0.46, 0.42, 10, 0xc98f4e, { at: [0, 0.21, 0] })
      .ring(0.62, 0.08, 0x8a5a33, { at: [0, 0.43, 0], turn: [Math.PI / 2, 0, 0] }, 12, 5);
    chestnut(basket, 0, 0.66, 0.05, 0.27, 0.4);
    chestnut(basket, -0.3, 0.55, -0.08, 0.22, 1.4);
    chestnut(basket, 0.3, 0.54, -0.1, 0.22, 2.4);
    const single = new ShapeBuilder();
    chestnut(single, 0, 0, 0, 0.26, 0);
    const loaf = new ShapeBuilder().ball(0.32, 0xd98f45, { scale: [1.15, 0.78, 0.92] }, 10, 6).ball(0.13, 0xf0bd74, { at: [0, 0.23, 0] }, 7, 5);
    const nut = this.owned.keep(single.build());
    this.baskets = this.owned.keep(new InstancedMesh(this.owned.keep(basket.build()), material, Math.max(1, level.weapons.length)));
    this.carried = this.owned.keep(new InstancedMesh(nut, material, players));
    this.loaves = this.owned.keep(new InstancedMesh(this.owned.keep(loaf.build()), material, players));
    this.thrown = new Mesh(nut, material);
    this.thrown.visible = false;
    this.lastCarried = Array.from({ length: players }, () => 'chestnut');
    this.baskets.castShadow = true;
    for (const mesh of [this.baskets, this.carried, this.loaves]) mesh.frustumCulled = false;
    this.group.add(this.baskets, this.carried, this.loaves, this.thrown);
  }

  throwFrom(player: number, from: Place, to: { x: number; z: number }, land: () => void): void {
    this.thrown.geometry = this.lastCarried[player] === 'loaf' ? this.loaves.geometry : this.carried.geometry;
    this.flight = { from: new Vector3(from.x, this.groundAt(from.x, from.z) + 1.8, from.z), to: new Vector3(to.x, this.groundAt(to.x, to.z) + 0.9, to.z), seconds: 0, land };
  }

  update(state: MatchState, places: readonly Place[], seconds: number, delta: number, isOverview: boolean): void {
    const matrix = new Matrix4();
    const upright = new Quaternion();
    const { size, weapons } = this.level;
    weapons.forEach((cell, index) => {
      const [x, z] = [centreX(size, cell), centreZ(size, cell)];
      const isThere = !isOverview && state.weapons[index].readyAt <= state.tick && this.vision.sees(x, z, BODY_ROOM);
      const grown = isThere ? 1.15 : 0;
      this.baskets.setMatrixAt(index, matrix.compose(new Vector3(x, this.groundAt(x, z) + Math.sin(seconds * 2.4) * 0.06 + 0.06, z), upright, new Vector3(grown, grown, grown)));
    });
    this.baskets.instanceMatrix.needsUpdate = true;
    places.forEach(({ x, z, height }, index) => {
      const item = state.players[index].carries;
      if (item) this.lastCarried[index] = item;
      const isSeen = index === this.own || this.vision.sees(x, z, BODY_ROOM);
      const at = new Vector3(x + 0.62, this.groundAt(x, z) + height + 2.55 + Math.sin(seconds * 3 + index) * 0.06, z);
      const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), seconds * 1.6);
      const shown = (kind: typeof item): Vector3 => new Vector3().setScalar(isSeen && item === kind ? 1.1 : 0);
      this.carried.setMatrixAt(index, matrix.compose(at, turn, shown('chestnut')));
      this.loaves.setMatrixAt(index, matrix.compose(at, turn, shown('loaf')));
    });
    this.carried.instanceMatrix.needsUpdate = true;
    this.loaves.instanceMatrix.needsUpdate = true;
    this.fly(delta);
  }

  private fly(delta: number): void {
    this.thrown.visible = this.flight !== null;
    if (!this.flight) return;
    const { from, to, land } = this.flight;
    this.flight.seconds += delta;
    const share = Math.min(1, this.flight.seconds / FLIGHT);
    this.thrown.position.lerpVectors(from, to, share).y += Math.sin(share * Math.PI) * 0.9;
    this.thrown.rotation.x = share * 9;
    if (share < 1) return;
    this.flight = null;
    land();
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
