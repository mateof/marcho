import { type BufferGeometry, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ShapeBuilder } from './ShapeBuilder';

const PAINTS = { fixed: 0, coat: 1, parapet: 1.25, roof: 2 } as const;

export class PaintedShape {
  readonly fixed = new ShapeBuilder();
  readonly coat = new ShapeBuilder();
  readonly parapet = new ShapeBuilder();
  readonly roof = new ShapeBuilder();

  build(floor: number, reach: number): BufferGeometry {
    const layers = (['fixed', 'coat', 'parapet', 'roof'] as const).flatMap((name) => {
      if (this[name].isEmpty) return [];
      const geometry = this[name].build({ floor, reach });
      geometry.setAttribute('paint', new Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count).fill(PAINTS[name]), 1));
      return [geometry];
    });
    const merged = mergeGeometries(layers, false);
    if (!merged) throw new Error('The layers of the shape do not share the same attributes');
    layers.forEach((layer) => layer.dispose());
    return merged;
  }
}
