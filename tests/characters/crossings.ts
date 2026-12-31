import { Box3, Bone, Matrix4, Quaternion, Ray, Vector3 } from 'three';
import type { Pose } from '../../src/characters/animation/pose';
import type { BoneSpec } from '../../src/characters/rig';
import type { Sculpt } from '../../src/characters/Sculpt';

export interface PosedPiece {
  points: Vector3[];
  triangles: (readonly [number, number, number])[];
}

export function boneMatrices(specs: readonly BoneSpec[], pose: Pose): Map<string, Matrix4> {
  const bones = new Map<string, Bone>();
  for (const { name, parent, at } of specs) {
    const bone = new Bone();
    const base = specs.find((other) => other.name === parent)?.at ?? [0, 0, 0];
    bone.position.set(at[0] - base[0], at[1] - base[1], at[2] - base[2]);
    bone.quaternion.copy(pose.bones[name] ?? new Quaternion());
    if (parent) bones.get(parent)?.add(bone);
    bones.set(name, bone);
  }
  for (const { name, parent } of specs) if (!parent) bones.get(name)?.updateMatrixWorld(true);
  return new Map(specs.map(({ name, at }) => [name, (bones.get(name) as Bone).matrixWorld.clone().multiply(new Matrix4().makeTranslation(-at[0], -at[1], -at[2]))]));
}

export function posed({ data }: Sculpt, matrices: ReadonlyMap<string, Matrix4>): PosedPiece {
  const points = data.skins.map((weights, index) => {
    const rest = new Vector3().fromArray(data.positions, index * 3);
    const total = weights.reduce((sum, [, weight]) => sum + weight, 0);
    const moved = new Vector3();
    for (const [name, weight] of weights) moved.addScaledVector(rest.clone().applyMatrix4(matrices.get(name) as Matrix4), weight / total);
    return moved;
  });
  const triangles: (readonly [number, number, number])[] = [];
  for (let index = 0; index < data.indices.length; index += 3) triangles.push([data.indices[index], data.indices[index + 1], data.indices[index + 2]]);
  return { points, triangles };
}

function edgesThrough(from: PosedPiece, into: PosedPiece): number {
  const box = new Box3().setFromPoints(into.points);
  const near = new Box3().setFromPoints(from.points);
  const faces = into.triangles.map(([a, b, c]) => {
    const corners = [into.points[a], into.points[b], into.points[c]] as const;
    return { corners, box: new Box3().setFromPoints([...corners]) };
  }).filter((face) => face.box.intersectsBox(near));
  const ray = new Ray();
  const hit = new Vector3();
  const seen = new Set<string>();
  let crossings = 0;
  for (const triangle of from.triangles) {
    for (let side = 0; side < 3; side++) {
      const [a, b] = [triangle[side], triangle[(side + 1) % 3]];
      const name = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (seen.has(name)) continue;
      seen.add(name);
      const [start, end] = [from.points[a], from.points[b]];
      const span = new Box3().setFromPoints([start, end]);
      if (!span.intersectsBox(box)) continue;
      const length = start.distanceTo(end);
      if (length < 1e-6) continue;
      ray.origin.copy(start);
      ray.direction.copy(end).sub(start).divideScalar(length);
      if (faces.some((face) => span.intersectsBox(face.box) && ray.intersectTriangle(...face.corners, false, hit) && hit.distanceTo(start) < length)) crossings++;
    }
  }
  return crossings;
}

const boxOf = ({ points, triangles }: PosedPiece): Box3 => new Box3().setFromPoints(triangles.flatMap((corners) => corners.map((index) => points[index])));

export const crossings = (one: PosedPiece, other: PosedPiece): number => (boxOf(one).intersectsBox(boxOf(other)) ? edgesThrough(one, other) + edgesThrough(other, one) : 0);
