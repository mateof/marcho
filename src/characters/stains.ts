import { type BufferGeometry, Matrix4, Quaternion, Ray, Vector3 } from 'three';
import { BODY_BONES, type BodyBone, type Point } from './rig';

export interface StainSpot {
  bone: BodyBone;
  at: Vector3;
  normal: Vector3;
}

interface Aim {
  bones: readonly BodyBone[];
  from: Point;
  to: Point;
}

const AIMS = {
  hat: { bones: ['hat', 'head'], from: [0.12, 3, 0.02], to: [0.08, 1.2, -0.04] },
  shoulder: { bones: ['upperArmL'], from: [1, 1.7, 0.25], to: [0.24, 0.68, 0] },
} as const satisfies Record<string, Aim>;

export type StainPlace = keyof typeof AIMS;
const MOSTLY = 0.5;
const UP = new Vector3(0, 1, 0);

export function stainSpot(geometry: BufferGeometry, place: StainPlace): StainSpot {
  const { bones: wanted, from, to } = AIMS[place];
  const positions = geometry.getAttribute('position');
  const bones = geometry.getAttribute('skinIndex');
  const weights = geometry.getAttribute('skinWeight');
  const index = geometry.getIndex();
  if (!index) throw new Error('The body has no faces to stain');
  const boneUnder = (vertex: number): BodyBone | undefined => {
    const slot = [0, 1, 2, 3].find((candidate) => weights.getComponent(vertex, candidate) >= MOSTLY);
    return slot === undefined ? undefined : wanted.find((name) => BODY_BONES[bones.getComponent(vertex, slot)].name === name);
  };
  const start = new Vector3(...from);
  const ray = new Ray(start, new Vector3(...to).sub(start).normalize());
  const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
  const hit = new Vector3();
  let spot: StainSpot | null = null;
  let nearest = Infinity;
  for (let face = 0; face < index.count; face += 3) {
    const found = [0, 1, 2].map((corner) => index.getX(face + corner));
    const bone = found.map(boneUnder).find((name) => name !== undefined);
    if (!bone) continue;
    corners.forEach((corner, which) => corner.fromBufferAttribute(positions, found[which]));
    if (!ray.intersectTriangle(...corners, true, hit)) continue;
    const distance = hit.distanceTo(start);
    if (distance >= nearest) continue;
    nearest = distance;
    const normal = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).normalize();
    spot = { bone, at: hit.clone(), normal };
  }
  if (!spot) throw new Error(`Nothing to stain on the ${place}`);
  return spot;
}

export function stainMatrix({ bone, at, normal }: StainSpot, size: number): Matrix4 {
  const [x, y, z] = BODY_BONES.find(({ name }) => name === bone)!.at;
  const lean = normal.clone().lerp(UP, 0.35).normalize();
  return new Matrix4().compose(at.clone().sub(new Vector3(x, y, z)), new Quaternion().setFromUnitVectors(UP, lean), new Vector3(size, size, size));
}
