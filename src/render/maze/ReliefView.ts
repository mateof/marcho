import { Group, InstancedMesh, type Material, Matrix4, Mesh } from 'three';
import type { Level } from '../../sim/types';
import { MAZE } from '../../sim/tuning';
import { COVERS_ORDER } from '../actors/Silhouette';
import { Owned } from '../core/Owned';
import { PALETTE } from '../core/palette';
import { ShapeBuilder } from '../core/ShapeBuilder';
import type { Footing } from './footings';
import { groundOf, isHilly } from './ground';
import { buildLedges, ledgeOf, type LedgePlace } from './ledges';
import { buildCrossings, Water } from './streams';

const LEAST_STEP = 0.03;
const PLINTH = 0x94889c;
const PLINTH_OUT = 0.05;
const ARROWS_WITHIN = MAZE.cell * 2;
const ARROW_SECONDS = 1.2;
const ARROW_DIP = 0.1;
const ARROW_BACK = 0.72;
const ARROWS_APART = 0.62;

function arrow(): ShapeBuilder {
  const shape = new ShapeBuilder();
  for (const [size, color, y] of [[1, PALETTE.ink, 0], [0.72, PALETTE.ember, 0.05]] as const) {
    shape.cylinder(0.36 * size, 0.36 * size, 0.06, 3, color, { at: [0, y, 0], glow: 0.3 });
  }
  return shape;
}

export class ReliefView {
  readonly group = new Group();
  private readonly owned = new Owned();
  private readonly ledges: readonly LedgePlace[];
  private readonly arrows: InstancedMesh;
  private readonly water: Water | null;

  static for(level: Level, footings: readonly Footing[], material: Material): ReliefView | null {
    return isHilly(level) || level.streams.length > 0 ? new ReliefView(level, footings, material) : null;
  }

  private constructor(level: Level, footings: readonly Footing[], material: Material) {
    const groundAt = groundOf(level);
    const shape = new ShapeBuilder();
    buildLedges(shape, level);
    buildCrossings(shape, level, groundAt);
    for (const { x, z, width, depth, top, bottom } of footings) {
      if (top - bottom < LEAST_STEP) continue;
      shape.box([width + PLINTH_OUT, top - bottom + PLINTH_OUT, depth + PLINTH_OUT], PLINTH, { at: [x, (top + bottom) / 2, z] }, 0.02);
    }
    if (!shape.isEmpty) {
      const stones = new Mesh(this.owned.keep(shape.build()), material);
      stones.renderOrder = COVERS_ORDER;
      stones.castShadow = true;
      stones.receiveShadow = true;
      this.group.add(stones);
    }
    this.water = level.streams.length > 0 ? new Water(level, groundAt) : null;
    if (this.water) this.group.add(this.water.mesh);
    this.ledges = level.drops.map((drop) => ledgeOf(level, drop));
    this.arrows = this.owned.keep(new InstancedMesh(this.owned.keep(arrow().build()), material, Math.max(1, this.ledges.length * 2)));
    this.arrows.frustumCulled = false;
    this.group.add(this.arrows);
  }

  update({ x, z }: { x: number; z: number }, seconds: number, isStill: boolean): void {
    this.water?.update(isStill ? 0 : seconds);
    const beat = isStill ? 0 : Math.max(0, Math.sin((seconds / ARROW_SECONDS) * Math.PI * 2));
    const [place, ahead] = [new Matrix4(), new Matrix4()];
    let shown = 0;
    for (const ledge of this.ledges) {
      if (Math.hypot(ledge.x - x, ledge.z - z) > ARROWS_WITHIN) continue;
      for (const side of [-1, 1]) {
        const back = ARROW_BACK - beat * ARROW_DIP;
        place.makeRotationY(ledge.turn).setPosition(ledge.x, ledge.top, ledge.z).multiply(ahead.makeTranslation(side * ARROWS_APART, 0.12 - beat * ARROW_DIP * 0.5, -back));
        this.arrows.setMatrixAt(shown++, place);
      }
    }
    this.arrows.count = shown;
    this.arrows.visible = shown > 0;
    this.arrows.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.water?.dispose();
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
