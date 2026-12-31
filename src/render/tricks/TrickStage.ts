import { type BufferGeometry, Group, InstancedMesh, type Material, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { centreX, centreZ } from '../../sim/space';
import { EFFECTS, SHELL, SLAP } from '../../sim/tricks/tables';
import { ITEM_IDS, type ItemId } from '../../sim/tricks/types';
import type { Level, SimEvent } from '../../sim/types';
import { Owned } from '../core/Owned';
import { ShapeBuilder } from '../core/ShapeBuilder';
import { BODY_ROOM, type Vision } from '../core/Vision';
import type { GroundAt } from '../maze/ground';
import type { Snapshot } from '../WorldView';
import { fairBasket, flameRing, ITEM_SHAPES, openHand } from './shapes';

const OWN_BASKETS_OF = 0;
const HAND_HEIGHT = 2.7;
const SPIN = 5;

export class TrickStage {
  readonly group = new Group();
  isStill = false;
  private readonly owned = new Owned();
  private readonly shapes = new Map<ItemId, BufferGeometry>();
  private readonly inHand: Mesh[];
  private readonly flames: Mesh[];
  private readonly hands: Mesh[];
  private readonly shells: Mesh[];
  private baskets: InstancedMesh | null = null;

  constructor(
    private readonly level: Level,
    players: number,
    private readonly material: Material,
    private readonly vision: Vision,
    private readonly groundAt: GroundAt,
  ) {
    for (const id of ITEM_IDS) {
      const shape = new ShapeBuilder();
      ITEM_SHAPES[id](shape);
      this.shapes.set(id, this.owned.keep(shape.build()));
    }
    const flame = this.owned.keep(flameRing(new ShapeBuilder()).build());
    const hand = this.owned.keep(openHand(new ShapeBuilder()).build());
    const each = (geometry: BufferGeometry): Mesh[] =>
      Array.from({ length: players }, () => {
        const mesh = new Mesh(geometry, material);
        mesh.visible = false;
        this.group.add(mesh);
        return mesh;
      });
    this.inHand = each(this.shapes.get('queimada')!);
    this.flames = each(flame);
    this.hands = each(hand);
    this.shells = each(this.shapes.get('vieira')!);
  }

  react(_event: SimEvent, _snapshot: Snapshot): void {}

  update({ state, places, bodies }: Snapshot, seconds: number, _delta: number): void {
    const { tricks, players } = state;
    if (tricks === null) return;
    const isSeen = (x: number, z: number): boolean => this.vision.sees(x, z, BODY_ROOM);
    this.layBaskets(tricks.baskets.length);
    const matrix = new Matrix4();
    const upright = new Quaternion();
    tricks.baskets.forEach(({ cell, openedBy }, index) => {
      const [x, z] = [centreX(this.level.size, cell), centreZ(this.level.size, cell)];
      const size = state.tick >= 0 && !openedBy.includes(OWN_BASKETS_OF) && isSeen(x, z) ? 1.1 : 0;
      this.baskets!.setMatrixAt(index, matrix.compose(new Vector3(x, this.groundAt(x, z) + 0.05, z), upright, new Vector3(size, size, size)));
    });
    if (this.baskets) this.baskets.instanceMatrix.needsUpdate = true;
    places.forEach(({ x, z, height }, index) => {
      const { item, effects, facingX, facingZ } = players[index];
      const ground = this.groundAt(x, z);
      const held = this.inHand[index];
      held.visible = item !== null && isSeen(x, z);
      if (item) held.geometry = this.shapes.get(item)!;
      held.position.set(x - 0.62, ground + height + HAND_HEIGHT, z);
      const flame = this.flames[index];
      flame.visible = effects.flame > 0 && isSeen(x, z);
      flame.position.set(x, ground + 0.15, z);
      flame.scale.setScalar(0.6 + 0.4 * (effects.flame / EFFECTS.flame.ticks));
      flame.rotation.y = this.isStill ? 0 : seconds;
      const slap = tricks.slaps.find(({ by }) => by === index);
      const hand = this.hands[index];
      hand.visible = slap !== undefined && isSeen(x, z);
      const reach = slap ? 1 - slap.ticksLeft / SLAP.warnTicks : 0;
      hand.position.set(x + facingX * (0.4 + reach * 0.6), ground + 1.9 - reach * 0.5, z + facingZ * (0.4 + reach * 0.6));
      hand.rotation.y = Math.atan2(facingX, facingZ);
    });
    this.shells.forEach((shell, index) => {
      const body = bodies.find(({ trick, by }) => trick === 'vieira' && by === index);
      shell.visible = body !== undefined && isSeen(body.x, body.z);
      if (!body) return;
      shell.position.set(body.x, this.groundAt(body.x, body.z) + SHELL.radius + 0.1, body.z);
      shell.rotation.set(0, Math.atan2(-body.vz, body.vx), this.isStill ? 0 : -seconds * SPIN);
    });
  }

  private layBaskets(count: number): void {
    if (this.baskets || count === 0) return;
    this.baskets = this.owned.keep(new InstancedMesh(this.owned.keep(fairBasket(new ShapeBuilder()).build()), this.material, count));
    this.baskets.frustumCulled = false;
    this.group.add(this.baskets);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
