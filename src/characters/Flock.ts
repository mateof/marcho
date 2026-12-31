import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Euler, Group, InstancedMesh, type Material, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { Pose } from './animation/pose';
import type { Posable } from './animation/Animator';
import type { BoneSpec, Point } from './rig';
import type { Sculpt } from './Sculpt';

export interface Spot {
  x: number;
  z: number;
  y?: number;
  turn?: number;
  size?: number;
}

export interface FlockMember extends Posable {
  place(spot: Spot): void;
  hide(): void;
}

const NOWHERE = new Matrix4().makeScale(0, 0, 0);
const UPRIGHT = new Vector3(1, 1, 1);

export function boneMatrices(specs: readonly BoneSpec[], { bones, shift, stretch }: Pose): Map<string, Matrix4> {
  const found = new Map<string, Matrix4>();
  const at = new Map<string, Point>(specs.map((spec) => [spec.name, spec.at]));
  for (const { name, parent, at: joint } of specs) {
    const root = name === 'root';
    const base = parent === null ? ([0, 0, 0] as const) : (at.get(parent) as Point);
    const local = new Vector3(joint[0] - base[0], joint[1] - base[1], joint[2] - base[2]);
    if (root) local.add(new Vector3(...shift));
    const wide = 1 / Math.sqrt(stretch);
    const matrix = new Matrix4().compose(local, bones[name] ?? new Quaternion(), root ? new Vector3(wide, stretch, wide) : UPRIGHT);
    found.set(name, parent === null ? matrix : (found.get(parent) as Matrix4).clone().multiply(matrix));
  }
  for (const { name, at: joint } of specs) found.get(name)?.multiply(new Matrix4().makeTranslation(-joint[0], -joint[1], -joint[2]));
  return found;
}

export function rigidPieces(sculpt: Sculpt, bones: readonly BoneSpec[], morphs: readonly string[]): Map<string, BufferGeometry> {
  const { skins, indices } = sculpt.data;
  const whole = sculpt.build(bones.map(({ name }) => name), morphs);
  const owner = (index: number): string => {
    if (skins[index].length !== 1) throw new Error('A creature that is drawn by the dozen needs each vertex on a single bone');
    return skins[index][0][0];
  };
  const faces = new Map<string, number[]>();
  for (let index = 0; index < indices.length; index += 3) {
    const corners = indices.slice(index, index + 3);
    const bone = owner(corners[0]);
    if (corners.some((corner) => owner(corner) !== bone)) throw new Error(`A triangle of ${bone} is shared with another bone`);
    const list = faces.get(bone) ?? [];
    faces.set(bone, list);
    list.push(...corners);
  }
  const pieces = new Map<string, BufferGeometry>();
  for (const [bone, corners] of faces) {
    const used = [...new Set(corners)];
    const renamed = new Map(used.map((index, place) => [index, place]));
    const pick = (attribute: BufferAttribute): BufferAttribute => {
      const { itemSize, array } = attribute;
      return new BufferAttribute(new Float32Array(used.flatMap((index) => Array.from(array.slice(index * itemSize, (index + 1) * itemSize)))), itemSize);
    };
    const piece = new BufferGeometry();
    for (const name of ['position', 'normal', 'color', 'uv', 'glow']) piece.setAttribute(name, pick(whole.getAttribute(name) as BufferAttribute));
    piece.setIndex(corners.map((index) => renamed.get(index) as number));
    piece.morphTargetsRelative = true;
    piece.morphAttributes.position = (whole.morphAttributes.position ?? []).map((attribute) => pick(attribute as BufferAttribute));
    pieces.set(bone, piece);
  }
  whole.dispose();
  return pieces;
}

export class Flock {
  readonly group = new Group();
  readonly members: readonly FlockMember[];
  private readonly meshes = new Map<string, InstancedMesh>();

  constructor(
    sculpt: Sculpt,
    material: Material,
    private readonly bones: readonly BoneSpec[],
    private readonly morphs: readonly string[],
    count: number,
  ) {
    for (const [bone, geometry] of rigidPieces(sculpt, bones, morphs)) {
      const mesh = new InstancedMesh(geometry, material, count);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.meshes.set(bone, mesh);
      this.group.add(mesh);
    }
    this.members = Array.from({ length: count }, (_, index) => this.member(index));
  }

  dispose(): void {
    for (const mesh of this.meshes.values()) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.group.removeFromParent();
  }

  private member(index: number): FlockMember {
    const where = new Matrix4();
    const faces = new Mesh();
    const hide = (): void => {
      for (const mesh of this.meshes.values()) {
        mesh.setMatrixAt(index, NOWHERE);
        mesh.instanceMatrix.needsUpdate = true;
      }
    };
    faces.morphTargetInfluences = this.morphs.map(() => 0);
    for (const mesh of this.meshes.values()) mesh.setMorphAt(index, faces);
    hide();
    return {
      hide,
      place({ x, z, y = 0, turn = 0, size = 1 }) {
        where.compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, turn, 0)), new Vector3(size, size, size));
      },
      show: (pose) => {
        const matrices = boneMatrices(this.bones, pose);
        faces.morphTargetInfluences = this.morphs.map((name) => Math.min(1, Math.max(0, pose.faces[name] ?? 0)));
        for (const [bone, mesh] of this.meshes) {
          mesh.setMatrixAt(index, where.clone().multiply(matrices.get(bone) as Matrix4));
          mesh.instanceMatrix.needsUpdate = true;
          mesh.setMorphAt(index, faces);
          if (mesh.morphTexture) mesh.morphTexture.needsUpdate = true;
        }
      },
    };
  }
}
