import { Bone, type BufferGeometry, type Material, Matrix4, Skeleton, SkinnedMesh, Vector3 } from 'three';
import type { Pose } from './animation/pose';
import { hand, SIDES } from './limbs';
import { MORPHS, PLAYER_MORPHS } from './morphs';
import { PEOPLE, type PersonId } from './people';
import { BODY_BONES, type BoneSpec } from './rig';
import { type Detail, Sculpt } from './Sculpt';
import { BODY_PIECES } from './wardrobe/bodies';
import { EXTRA_PIECES, THREAD_PIECES } from './wardrobe/extras';
import { HEAD_PIECES } from './wardrobe/heads';
import { sewMend } from './wardrobe/mend';
import type { Outfit } from './wardrobe/pieces';
import { SHOE_PIECES } from './wardrobe/shoes';

export const BODY_BONE_NAMES = BODY_BONES.map(({ name }) => name);

const DRAWN_BY: Partial<Record<Outfit['extra'], PersonId>> = { barnacles: 'suso', bagpipe: 'anxo' };

const NEGATIVE_FACES = new Set(['lookX', 'lookY', 'browSkew']);

export function sculptPerson(id: PersonId, outfit: Outfit = PEOPLE[id].outfit, detail?: Detail): Sculpt {
  const person = PEOPLE[id];
  const body = BODY_PIECES[outfit.body];
  const sculpt = new Sculpt(detail);
  person.head(sculpt);
  const hat = new Sculpt(detail);
  HEAD_PIECES[outfit.head](hat, person.hair);
  hat.data.skins.forEach((weights, index) => {
    hat.data.skins[index] = weights.map(([bone, weight]) => [bone === 'head' ? 'hat' : bone, weight]);
  });
  sculpt.merge(hat);
  body.build(sculpt, person.skin);
  sewMend(sculpt, body.mend);
  for (const side of SIDES) hand(sculpt, side, person.skin);
  SHOE_PIECES[outfit.shoes](sculpt);
  EXTRA_PIECES[outfit.extra](sculpt, body, DRAWN_BY[outfit.extra] === id);
  THREAD_PIECES[outfit.thread](sculpt, body);
  person.prop(sculpt, outfit);
  return sculpt;
}

export class CharacterModel {
  readonly mesh: SkinnedMesh<BufferGeometry, Material>;
  readonly bones: ReadonlyMap<string, Bone>;
  readonly rest: ReadonlyMap<string, Vector3>;
  private patched = false;

  constructor(sculpt: Sculpt, material: Material, specs: readonly BoneSpec[] = BODY_BONES, morphs: readonly string[] = specs === BODY_BONES ? PLAYER_MORPHS : MORPHS) {
    const geometry = sculpt.build(specs.map(({ name }) => name), morphs);
    this.mesh = new SkinnedMesh(geometry, material);
    const bones = new Map<string, Bone>();
    const rest = new Map<string, Vector3>();
    for (const { name, parent, at } of specs) {
      const bone = new Bone();
      bone.name = name;
      const base = specs.find((other) => other.name === parent)?.at ?? [0, 0, 0];
      bone.position.set(at[0] - base[0], at[1] - base[1], at[2] - base[2]);
      rest.set(name, bone.position.clone());
      bones.set(name, bone);
      const holder = parent === null ? this.mesh : bones.get(parent);
      if (!holder) throw new Error(`The bone ${name} hangs from ${parent}, which does not exist yet`);
      holder.add(bone);
    }
    const inverses = specs.map(({ at }) => new Matrix4().makeTranslation(-at[0], -at[1], -at[2]));
    this.mesh.bind(new Skeleton([...bones.values()], inverses), new Matrix4());
    this.mesh.morphTargetDictionary = Object.fromEntries(morphs.map((name, index) => [name, index]));
    this.mesh.morphTargetInfluences = morphs.map(() => 0);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.bones = bones;
    this.rest = rest;
  }

  setMorph(name: string, share: number): void {
    const index = this.mesh.morphTargetDictionary?.[name];
    if (index === undefined || !this.mesh.morphTargetInfluences) throw new Error(`This character has no face called ${name}`);
    this.mesh.morphTargetInfluences[index] = share;
  }

  get isPatched(): boolean {
    return this.patched;
  }

  set isPatched(patched: boolean) {
    this.patched = patched;
    this.setMorph('patched', patched ? 1 : 0);
  }

  liftHat(lift: number, turn: number): void {
    const [hat, rest] = [this.bones.get('hat'), this.rest.get('hat')];
    if (!hat || !rest) throw new Error('This character has no hat to lift');
    hat.position.set(rest.x, rest.y + lift, rest.z);
    hat.rotation.set(0, turn, 0);
  }

  worldOf(name: string): Matrix4 {
    const bone = this.bones.get(name);
    if (!bone) throw new Error(`This character has no bone called ${name}`);
    bone.updateWorldMatrix(true, false);
    return bone.matrixWorld.clone();
  }

  show({ bones, faces, shift, stretch }: Pose): void {
    for (const [name, bone] of this.bones) {
      const turn = bones[name];
      if (turn) bone.quaternion.copy(turn);
      else bone.quaternion.identity();
    }
    const root = this.bones.get('root');
    const rest = this.rest.get('root');
    if (root && rest) {
      root.position.set(rest.x + shift[0], rest.y + shift[1], rest.z + shift[2]);
      const wide = 1 / Math.sqrt(stretch);
      root.scale.set(wide, stretch, wide);
    }
    this.mesh.morphTargetInfluences?.fill(0);
    for (const [name, share] of Object.entries(faces)) this.setMorph(name, Math.max(NEGATIVE_FACES.has(name) ? -1 : 0, Math.min(1, share)));
    if (this.patched) this.setMorph('patched', 1);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.skeleton.dispose();
  }
}
