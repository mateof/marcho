import { Euler, Group, InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from 'three';
import { heightOf } from '../../sim/player';
import { centreX, centreZ } from '../../sim/space';
import { spinLeft } from '../../sim/tricks/shells';
import { EFFECTS, FIRE, SHELL, SLAP, WARN_TICKS } from '../../sim/tricks/tables';
import { ITEM_IDS, type ItemId } from '../../sim/tricks/types';
import type { Level, PlayerState, SimEvent } from '../../sim/types';
import { Owned } from '../core/Owned';
import { ShapeBuilder } from '../core/ShapeBuilder';
import { BODY_ROOM, type Vision } from '../core/Vision';
import type { Snapshot } from '../WorldView';
import { ITEM_SHAPES, PROP_SHAPES, type PropId } from './shapes';

type ShapeId = ItemId | PropId;

interface Spot {
  x: number;
  z: number;
}

const OWN_BASKETS_OF = 0;
const HAND_HEIGHT = 2.7;
const CLOUD_HEIGHT = 3.4;
const MOUTH_HEIGHT = 1.5;
const THROWN_HEIGHT = 2.2;
const SPIN = 5;
const ROOM: Record<PropId, number> = { basket: 24, flames: 4, hand: 4, ring: 4, thrown: 4, fire: 4, arm: 4, sucker: 4, puddle: 24 };
const ITEM_ROOM = 24;
const PROP_IDS = Object.keys(PROP_SHAPES) as PropId[];

const between = (from: number, to: number, share: number): number => from + (to - from) * share;

export class TrickStage {
  readonly group = new Group();
  isStill = false;
  private readonly owned = new Owned();
  private readonly meshes = new Map<ShapeId, InstancedMesh>();
  private seconds = 0;

  constructor(
    private readonly level: Level,
    private readonly material: Material,
    private readonly vision: Vision,
  ) {
    this.group.name = 'tricks';
  }

  private build(): void {
    const add = (id: ShapeId, draw: (shape: ShapeBuilder) => unknown, room: number): void => {
      const shape = new ShapeBuilder();
      draw(shape);
      const mesh = this.owned.keep(new InstancedMesh(this.owned.keep(shape.build()), this.material, room));
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      this.meshes.set(id, mesh);
      this.group.add(mesh);
    };
    for (const id of ITEM_IDS) add(id, ITEM_SHAPES[id], ITEM_ROOM);
    for (const id of PROP_IDS) add(id, PROP_SHAPES[id], ROOM[id]);
  }

  react(_event: SimEvent, _snapshot: Snapshot): void {}

  update({ state, places, bodies }: Snapshot, seconds: number, _delta: number): void {
    const { tricks, players } = state;
    if (tricks === null) return;
    if (this.meshes.size === 0) this.build();
    this.seconds = this.isStill ? 0 : seconds;
    for (const mesh of this.meshes.values()) mesh.count = 0;
    if (state.tick >= 0) {
      for (const { cell, openedBy } of tricks.baskets) {
        if (!openedBy.includes(OWN_BASKETS_OF)) this.put('basket', { x: centreX(this.level.size, cell), z: centreZ(this.level.size, cell) }, 0.05, 0, 1.1);
      }
    }
    places.forEach((place, index) => {
      const player = players[index];
      if (player.mode === 'out') return;
      if (player.item) this.put(player.item, { x: place.x - 0.62, z: place.z }, place.height + HAND_HEIGHT);
      this.dress(player, place);
    });
    for (const { by, ticksLeft } of tricks.slaps) {
      const { facingX, facingZ } = players[by];
      const reach = 0.4 + 0.6 * (1 - ticksLeft / SLAP.warnTicks);
      this.put('hand', { x: places[by].x + facingX * reach, z: places[by].z + facingZ * reach }, 2.1 - reach * 0.5, Math.atan2(facingX, facingZ));
    }
    for (const { x, z, ticksLeft } of tricks.puddles) this.put('puddle', { x, z }, 0.04, 0, Math.min(1, ticksLeft / 30));
    if (tricks.cloud) this.put('orballo', places[tricks.cloud.holder], this.cloudHeight(), 0, 1.8);
    for (const threat of tricks.threats) {
      const { trick, by, victim, ticksLeft } = threat;
      const from = places[by];
      const share = 1 - ticksLeft / WARN_TICKS[trick];
      if (trick === 'chestnut' || trick === 'loaf') {
        this.put('ring', threat, 0.08, 0, 1.25 - share * 0.25);
        this.put('thrown', { x: between(from.x, threat.x, share), z: between(from.z, threat.z, share) }, 0.3 + heightOf(Math.max(1, ticksLeft)) + THROWN_HEIGHT * (1 - share));
      } else if (trick === 'polbo') this.stretch(from, places[victim], share);
      else if (trick === 'orballo') this.put('orballo', { x: between(from.x, places[victim].x, share), z: between(from.z, places[victim].z, share) }, this.cloudHeight(), 0, 1 + share * 0.8);
      else if (trick === 'tinta') this.put('tinta', from, HAND_HEIGHT, 0, 1 + share);
      else this.put('pemento', from, HAND_HEIGHT, this.seconds * SPIN, 1 + share * 0.6);
    }
    for (const body of bodies) this.lay(body, state.tick);
    for (const mesh of this.meshes.values()) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private cloudHeight(): number {
    return CLOUD_HEIGHT + Math.sin(this.seconds * 3) * 0.08;
  }

  private dress({ effects }: PlayerState, place: Spot & { height: number }): void {
    if (effects.flame > 0) this.put('flames', place, 0.15, this.seconds, 0.6 + 0.4 * (effects.flame / EFFECTS.flame.ticks));
    if (effects.umbrella > 0) this.put('paraugas', place, place.height + HAND_HEIGHT, 0, 2);
    if (effects.garlic > 0) this.put('allo', { x: place.x, z: place.z + 0.35 }, place.height + 1.1, 0, 0.9);
    if (effects.herbs > 0) this.put('herbas', { x: place.x + 0.62, z: place.z }, place.height + HAND_HEIGHT);
    if (effects.pepper > 0) this.put('pemento', { x: place.x + 0.62, z: place.z }, place.height + HAND_HEIGHT);
    if (effects.gripped > 0) this.put('sucker', place, 0.4, this.seconds, 1.5);
  }

  private stretch(from: Spot, to: Spot, share: number): void {
    const tip = { x: between(from.x, to.x, share), z: between(from.z, to.z, share) };
    const long = Math.max(0.1, Math.hypot(tip.x - from.x, tip.z - from.z));
    this.put('arm', { x: (from.x + tip.x) / 2, z: (from.z + tip.z) / 2 }, 0.3, Math.atan2(to.x - from.x, to.z - from.z), new Vector3(1, 1, long));
    this.put('sucker', tip, 0.4);
    this.put('polbo', from, 0.9, 0, 1.2);
  }

  private lay(body: Snapshot['bodies'][number], tick: number): void {
    const { trick, x, z, vx, vz, ticksLeft } = body;
    if (trick === 'platano') this.put('platano', { x, z }, 0.22, 0, 1.3);
    if (trick === 'fire') this.put('fire', { x, z }, MOUTH_HEIGHT, Math.atan2(vx, vz), Math.min(1, (FIRE.ticks - ticksLeft + 3) / 9, ticksLeft / 9));
    if (trick !== 'vieira') return;
    const isInHand = spinLeft(body) > 0;
    const turn = this.isStill ? 0 : (-tick / 60) * SPIN * (isInHand ? 3 : 1);
    this.put('vieira', { x, z }, isInHand ? HAND_HEIGHT : SHELL.radius + 0.1, Math.atan2(-vz, vx), isInHand ? 1.4 : 1, turn);
  }

  private put(id: ShapeId, { x, z }: Spot, height: number, turn = 0, size: number | Vector3 = 1, roll = 0): void {
    const mesh = this.meshes.get(id)!;
    if (mesh.count >= mesh.instanceMatrix.count || !this.vision.sees(x, z, BODY_ROOM)) return;
    const scale = typeof size === 'number' ? new Vector3(size, size, size) : size;
    mesh.setMatrixAt(mesh.count, new Matrix4().compose(new Vector3(x, height, z), new Quaternion().setFromEuler(new Euler(0, turn, roll, 'YXZ')), scale));
    mesh.count += 1;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
