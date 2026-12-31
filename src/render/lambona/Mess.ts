import { Matrix4, Vector3 } from 'three';
import type { Pose } from '../../characters/animation/pose';
import { flickAt, scrubAt, SHAKE_OUT_SECONDS, shakingOut, SHOULDER_FROM, WIPES_FROM, wiping } from '../../characters/animation/wiping';
import type { CharacterModel } from '../../characters/CharacterModel';
import { BODY_BONES, HAND } from '../../characters/rig';
import { stainMatrix, type StainPlace, stainSpot } from '../../characters/stains';
import { smooth } from '../../characters/math';
import { GULLS } from '../../sim/tuning';
import type { PlayerState } from '../../sim/types';

const SIZES: Record<StainPlace, number> = { hat: 0.19, shoulder: 0.12 };
const CLOTH_WIDTH = 0.44;
const CLOTH_LONG = 0.42;
const CLOTH_ABOVE = 0.09;
const UP = new Vector3(0, 1, 0);
const ELBOW = new Vector3(...BODY_BONES.find(({ name }) => name === 'foreArmR')!.at);
const PALM = new Vector3(-HAND.x, HAND.y, HAND.z).sub(ELBOW);

function laid(at: Vector3, towards: Vector3, facing: Vector3, scale: number): Matrix4 {
  const along = towards.clone().normalize();
  const across = along.clone().cross(facing);
  if (across.lengthSq() < 0.01) across.set(0, 0, 1);
  across.normalize();
  const normal = across.clone().cross(along);
  return new Matrix4().makeBasis(along.multiplyScalar(CLOTH_LONG * scale), normal.multiplyScalar(scale), across.multiplyScalar(CLOTH_WIDTH * scale)).setPosition(at);
}

export class Mess {
  private readonly spots: Record<StainPlace, { bone: string; matrix: Matrix4 }>;
  private share = 0;
  private isStained = false;
  private canWipe = false;
  private seconds = 0;
  private shaking = Infinity;

  constructor(private readonly model: CharacterModel) {
    const spotOf = (place: StainPlace): { bone: string; matrix: Matrix4 } => {
      const spot = stainSpot(model.mesh.geometry, place);
      return { bone: spot.bone, matrix: stainMatrix(spot, SIZES[place]) };
    };
    this.spots = { hat: spotOf('hat'), shoulder: spotOf('shoulder') };
  }

  update({ stainTicks, mode }: Pick<PlayerState, 'stainTicks' | 'mode'>, delta: number): void {
    const wasStained = this.isStained;
    this.isStained = stainTicks > 0;
    this.canWipe = mode === 'running';
    this.share = 1 - stainTicks / GULLS.stainTicks;
    this.seconds = this.isStained && wasStained ? this.seconds + delta : 0;
    this.shaking = this.isStained ? Infinity : wasStained ? 0 : this.shaking + delta;
  }

  get isWiping(): boolean {
    return this.isStained && this.canWipe;
  }

  private get isShaking(): boolean {
    return this.canWipe && this.shaking < SHAKE_OUT_SECONDS;
  }

  posed(pose: Pose): Pose {
    if (this.isWiping) return wiping(pose, this.share, this.seconds);
    return this.isShaking ? shakingOut(pose, this.shaking) : pose;
  }

  stains(): Matrix4[] {
    if (!this.isStained) return [];
    const { share } = this;
    const landed = 0.5 + smooth(0, 0.05, share) * 0.5;
    const left = { hat: smooth(SHOULDER_FROM, WIPES_FROM, share), shoulder: smooth(1, SHOULDER_FROM, share) };
    return (['hat', 'shoulder'] as const).flatMap((place) => {
      const size = landed * left[place];
      if (size < 0.03) return [];
      return [this.onBone(this.spots[place].bone).multiply(this.spots[place].matrix).scale(new Vector3(size, landed, size))];
    });
  }

  cloth(): Matrix4 | null {
    if (!this.isWiping && !this.isShaking) return null;
    const arm = this.onBone('foreArmR');
    const scale = new Vector3().setFromMatrixScale(arm).x;
    const hand = PALM.clone().applyMatrix4(arm);
    if (this.isWiping) return this.share < WIPES_FROM ? null : this.rubbing(hand, scale);
    return laid(hand, this.flicked(), UP, scale);
  }

  private rubbing(hand: Vector3, scale: number): Matrix4 {
    const { bone, matrix } = this.spots[this.share < SHOULDER_FROM ? 'hat' : 'shoulder'];
    const world = this.onBone(bone).multiply(matrix);
    const normal = new Vector3().setFromMatrixColumn(world, 1).normalize();
    const spot = new Vector3().setFromMatrixPosition(world).addScaledVector(normal, CLOTH_ABOVE * scale);
    const along = spot.clone().sub(hand);
    along.addScaledVector(normal, -along.dot(normal)).normalize();
    const rub = CLOTH_LONG * scale * (scrubAt(this.seconds) * 0.3 - 0.75);
    return laid(spot.addScaledVector(along, rub), along, normal, scale);
  }

  private flicked(): Vector3 {
    const outwards = new Vector3(-1, flickAt(this.shaking) * 0.9 - 0.1, 0.25);
    return outwards.transformDirection(this.model.mesh.matrixWorld);
  }

  private onBone(name: string): Matrix4 {
    const bone = this.model.bones.get(name);
    if (!bone) throw new Error(`This character has no bone called ${name}`);
    bone.updateWorldMatrix(true, false);
    return bone.matrixWorld.clone();
  }
}
