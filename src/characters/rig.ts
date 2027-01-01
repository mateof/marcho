export type Point = readonly [x: number, y: number, z: number];

export interface BoneSpec {
  name: string;
  parent: string | null;
  at: Point;
}

export const BODY_BONES = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'hips', parent: 'root', at: [0, 0.42, 0] },
  { name: 'chest', parent: 'hips', at: [0, 0.58, 0] },
  { name: 'head', parent: 'chest', at: [0, 0.86, 0] },
  { name: 'upperArmL', parent: 'chest', at: [0.19, 0.765, 0] },
  { name: 'foreArmL', parent: 'upperArmL', at: [0.3, 0.62, 0] },
  { name: 'upperArmR', parent: 'chest', at: [-0.19, 0.765, 0] },
  { name: 'foreArmR', parent: 'upperArmR', at: [-0.3, 0.62, 0] },
  { name: 'thighL', parent: 'hips', at: [0.1, 0.4, 0] },
  { name: 'shinL', parent: 'thighL', at: [0.105, 0.22, 0] },
  { name: 'thighR', parent: 'hips', at: [-0.1, 0.4, 0] },
  { name: 'shinR', parent: 'thighR', at: [-0.105, 0.22, 0] },
  { name: 'skirt', parent: 'hips', at: [0, 0.5, 0] },
  { name: 'held', parent: 'foreArmL', at: [0.39, 0.41, 0.03] },
  { name: 'back', parent: 'chest', at: [0, 0.78, -0.16] },
  { name: 'hat', parent: 'head', at: [0, 1.36, 0] },
] as const satisfies readonly BoneSpec[];

export const NEIGHBOUR_BONES: readonly BoneSpec[] = [...BODY_BONES.filter(({ name }) => name !== 'hat'), { name: 'stand', parent: null, at: [0, 0, 0] }];

export type BodyBone = (typeof BODY_BONES)[number]['name'];

export const HEAD = { x: 0, y: 1.13, z: 0.01 } as const;
export const HAND = { x: 0.375, y: 0.455, z: 0.025 } as const;
export const SOLE = 0;
