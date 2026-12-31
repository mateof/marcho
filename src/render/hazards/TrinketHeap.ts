import { Euler, Group, InstancedMesh, type Material, Matrix4, type Mesh, Quaternion, Vector3 } from 'three';
import type { Trinket, TrinketKind } from '../../characters/animation/trinkets';
import { TrinketModels } from '../../characters/TrinketModels';

const ROOM = 24;

export class TrinketHeap {
  readonly group = new Group();
  private readonly patterns: TrinketModels;
  private readonly piles = new Map<TrinketKind, InstancedMesh>();

  constructor(private readonly material: Material) {
    this.patterns = new TrinketModels(material);
  }

  show(trinkets: readonly Trinket[]): void {
    for (const pile of this.piles.values()) pile.count = 0;
    const matrix = new Matrix4();
    for (const trinket of trinkets) {
      const { kind, at, turn, size, tall = 1, flap = 0 } = trinket;
      if (size <= 0.01) continue;
      const pile = this.piles.get(kind) ?? this.pileOf(trinket);
      if (pile.count === ROOM) continue;
      matrix.compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(size, size * tall, size));
      pile.setMatrixAt(pile.count, matrix);
      pile.morphTargetInfluences = [flap];
      pile.count += 1;
    }
    for (const pile of this.piles.values()) {
      pile.visible = pile.count > 0;
      pile.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const pile of this.piles.values()) pile.dispose();
    this.patterns.dispose();
    this.group.removeFromParent();
  }

  private pileOf(trinket: Trinket): InstancedMesh {
    this.patterns.show([trinket]);
    const pattern = this.patterns.group.children.at(-1) as Mesh;
    const pile = new InstancedMesh(pattern.geometry, this.material, ROOM);
    pile.count = 0;
    pile.morphTargetInfluences = [0];
    pile.frustumCulled = false;
    this.piles.set(trinket.kind, pile);
    this.group.add(pile);
    return pile;
  }
}
