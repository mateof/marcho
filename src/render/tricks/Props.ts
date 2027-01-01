import { BatchedMesh, type BufferGeometry, Color, type Material, Matrix4 } from 'three';
import { ITEM_IDS, type ItemId } from '../../sim/tricks/types';
import { withoutHull } from './outline';
import { ITEM_SHAPES, PROP_SHAPES, type PropId } from './shapes';

export type ShapeId = ItemId | PropId;

export const MOST_PROPS = 220;
export const MOST_TRIANGLES = 4000;
const PLAIN = new Color(0xffffff);

export function trickShapes(): Map<ShapeId, BufferGeometry> {
  const shapes = new Map<ShapeId, BufferGeometry>(ITEM_IDS.map((id) => [id, ITEM_SHAPES[id]()]));
  for (const [id, draw] of Object.entries(PROP_SHAPES)) shapes.set(id as PropId, draw());
  return shapes;
}

interface Cut {
  id: number;
  triangles: number;
}

interface Asked {
  cuts: Record<'whole' | 'bare', Cut>;
  matrix: Matrix4;
  tint: Color;
}

export class Props {
  readonly mesh: BatchedMesh;
  private readonly cuts = new Map<ShapeId, Asked['cuts']>();
  private asked: Asked[] = [];
  private shown = 0;

  constructor(material: Material) {
    const shapes = [...trickShapes()].map(([id, whole]) => ({ id, whole, bare: withoutHull(whole) }));
    const cornersOf = (shape: BufferGeometry): number => shape.getAttribute('position').count;
    const corners = shapes.reduce((total, { whole, bare }) => total + cornersOf(whole) + (bare === whole ? 0 : cornersOf(bare)), 0);
    this.mesh = new BatchedMesh(MOST_PROPS, corners, 0, material);
    const keep = (shape: BufferGeometry): Cut => ({ id: this.mesh.addGeometry(shape), triangles: cornersOf(shape) / 3 });
    for (const { id, whole, bare } of shapes) {
      const kept = keep(whole);
      this.cuts.set(id, { whole: kept, bare: bare === whole ? kept : keep(bare) });
      whole.dispose();
      bare.dispose();
    }
    const first = this.cuts.get('dot')!.whole.id;
    for (let slot = 0; slot < MOST_PROPS; slot++) {
      this.mesh.addInstance(first);
      this.mesh.setColorAt(slot, PLAIN);
      this.mesh.setVisibleAt(slot, false);
    }
    this.mesh.perObjectFrustumCulled = false;
    this.mesh.sortObjects = false;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  add(id: ShapeId, matrix: Matrix4, tint: Color = PLAIN): void {
    if (this.asked.length < MOST_PROPS) this.asked.push({ cuts: this.cuts.get(id)!, matrix, tint });
  }

  clear(): void {
    this.asked = [];
  }

  show(): void {
    let triangles = this.asked.reduce((total, { cuts }) => total + cuts.whole.triangles, 0);
    for (let slot = this.asked.length - 1; slot >= 0; slot--) {
      const { cuts, matrix, tint } = this.asked[slot];
      const cut = triangles > MOST_TRIANGLES ? cuts.bare : cuts.whole;
      triangles -= cuts.whole.triangles - cut.triangles;
      this.mesh.setGeometryIdAt(slot, cut.id);
      this.mesh.setMatrixAt(slot, matrix);
      this.mesh.setColorAt(slot, tint);
    }
    const count = this.asked.length;
    for (let slot = Math.min(this.shown, count); slot < Math.max(this.shown, count); slot++) this.mesh.setVisibleAt(slot, slot < count);
    this.shown = count;
    this.mesh.visible = count > 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
  }
}
