import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry } from 'three';
import type { PaintedShape } from '../../core/PaintedShape';
import type { ShapeBuilder, Triple } from '../../core/ShapeBuilder';
import { COAT, opening } from '../../kit/facade';
import { MATERIALS } from '../../kit/materials';
import { crate } from '../../kit/solids';
import { TONES } from './tones';

export type Layers = Pick<PaintedShape, 'coat' | 'fixed' | 'roof'>;

export type Plan = readonly [across: number, along: number];
type Rim = readonly [...Plan, ...heights: number[]];

const STEPS_A_TURN = 9;
const THICK = 0.34;
const EAVES = 1.08;
const CRUMBLED = [1, 0.8, 0.93, 0.66, 0.86, 0.72, 0.97] as const;
export const COURSES = [0xffffff, 0xd2d2d6, 0xe6e6e8] as const;
export const STONES = [0xa39a90, 0x8f8794, 0xb3a89c] as const;

export const inOne = (shape: ShapeBuilder): Layers => ({ coat: shape, fixed: shape, roof: shape });

function surface(corners: readonly Triple[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners.flat(), 3));
  geometry.computeVertexNormals();
  return geometry;
}

function cornerOf([x, y, z]: Triple, sides: number, [across, along, ...heights]: Rim, step: number): Triple {
  const turn = ((step - 0.5) / sides) * Math.PI * 2;
  const round = Math.min(across, along);
  const reach = (part: number, half: number): number => part * round + Math.sign(part) * (half - round);
  return [x + reach(Math.sin(turn), across), y + heights[((step + sides) % sides) % heights.length], z + reach(Math.cos(turn), along)];
}

export function loft(shape: ShapeBuilder, at: Triple, sides: number, low: Rim, high: Rim, colors: readonly number[], glow = 0, [from, to]: readonly [number, number] = [0, sides]): void {
  for (let step = from; step < to; step++) {
    const [left, right, above, beside] = [[low, step], [low, step + 1], [high, step + 1], [high, step]].map(([rim, corner]) => cornerOf(at, sides, rim as Rim, corner as number));
    shape.add(surface([left, right, above, left, above, beside]), colors[(step + sides) % colors.length], { glow });
  }
}

export function boulder(shape: ShapeBuilder, at: Triple, scale: Triple, color: number, turn: number): void {
  shape.add(new IcosahedronGeometry(1, 0), color, { at, scale, turn: [0.3, turn, 0] });
}

export function hut({ coat, fixed, roof }: Layers, [x, y, z]: Triple, [across, along]: Plan, eaves: number, top: number, sides: number, stones: readonly number[], thatch: number): void {
  const [wide, long, low] = [across * EAVES, along * EAVES, eaves - 0.1];
  const short = Math.min(wide, long);
  const rim = (share: number, out = 0): Rim => [wide - short * share + out, long - short * share + out, low + (top - low) * share];
  loft(coat, [x, y, z], sides, [across, along, 0], [across, along, eaves], stones, COAT.glow);
  loft(roof, [x, y, z], sides, rim(0), rim(1), [thatch]);
  for (const share of [0.24, 0.52]) loft(fixed, [x, y, z], sides, rim(share, 0.05), rim(share + 0.06, 0.03), [MATERIALS.straw]);
  opening(fixed, { x, y: y + eaves * 0.44, width: Math.min(0.8, across * 0.7), height: eaves * 0.84, z: z + along }, TONES.hollow, TONES.paleStone);
}

export function ruin({ coat, fixed, roof }: Layers, [x, y, z]: Triple, [across, along]: Plan, height: number, sides: number, stones: readonly number[], crest: readonly number[], ground: number, hasHearth = true): void {
  const inner: Plan = [across - THICK, along - THICK];
  const crumbled = CRUMBLED.map((share) => share * height);
  const walled = [1, sides] as const;
  loft(coat, [x, y, z], sides, [across, along, 0], [across, along, ...crumbled], stones, COAT.glow, walled);
  loft(coat, [x, y, z], sides, [...inner, ...crumbled], [...inner, 0], stones, 0, walled);
  loft(roof, [x, y, z], sides, [across, along, ...crumbled], [...inner, ...crumbled], crest, 0, walled);
  fixed.add(surface(Array.from({ length: sides }, (_, step) => [[x, y + 0.03, z] as const, ...[step, step + 1].map((corner) => cornerOf([x, y, z], sides, [...inner, 0.03], corner))]).flat()), ground);
  const [jamb, front] = [Math.sin(Math.PI / sides) * across, z + Math.cos(Math.PI / sides) * along - THICK / 2];
  for (const at of [-jamb, jamb]) crate(fixed, [0.16, height * 0.9, THICK + 0.08], TONES.paleStone, [x + at, y + height * 0.45, front]);
  crate(fixed, [jamb * 2, 0.16, THICK + 0.1], TONES.paleStone, [x, y + 0.08, front]);
  if (!hasHearth) return;
  crate(fixed, [0.64, 0.16, 0.56], TONES.dryStone, [x, y + 0.1, z - along * 0.16]);
  fixed.panel(0.44, 0.36, TONES.hollow, { at: [x, y + 0.19, z - along * 0.16], turn: [-Math.PI / 2, 0, 0] });
}

export function rampart(shape: ShapeBuilder, at: Triple, [across, along]: Plan, height: number): void {
  const crest = CRUMBLED.map((share) => height * (0.72 + share * 0.28));
  const course = (row: number, ...heights: number[]): Rim => [across - row * 0.05, along - row * 0.05, ...heights];
  for (const row of [0, 1, 2]) loft(shape, at, 16, course(row, (row / 4) * height), course(row + 1, ...(row < 2 ? [((row + 1) / 4) * height] : crest)), [...STONES.slice(row), ...STONES.slice(0, row)], COAT.glow);
  loft(shape, at, 16, course(3, ...crest), [across - along * 0.6, along * 0.4, height * 0.9], [TONES.darkSlab, TONES.slab]);
  loft(shape, at, 16, [across - along * 0.6, along * 0.4, height * 0.9], [across - along, 0, height * 0.9], [TONES.slab, TONES.darkSlab]);
}

function spiral(radius: number, turns: number): BufferGeometry {
  const steps = Math.round(turns * STEPS_A_TURN);
  const thick = radius * 0.16;
  const rim = (step: number, out: number): Triple => {
    const reach = (step / steps) * (radius - thick) + out * thick;
    const turn = (step / STEPS_A_TURN) * Math.PI * 2;
    return [Math.cos(turn) * reach, Math.sin(turn) * reach, 0];
  };
  return surface(Array.from({ length: steps }, (_, step) => [rim(step, 0), rim(step, 1), rim(step + 1, 1), rim(step, 0), rim(step + 1, 1), rim(step + 1, 0)]).flat());
}

export function engravedSlab({ roof, fixed }: Layers, [x, y, z]: Triple, size: number, color: number, spirals: readonly Triple[]): void {
  const lean = 0.55;
  roof.box([size, size * 0.92, size * 0.19], color, { at: [x, y, z], turn: [-lean, 0, 0] }, size * 0.07);
  const out = size * 0.095 + 0.02;
  for (const [across, up, radius] of spirals) fixed.add(spiral(radius * size, radius * 12), 0xe9e2d2, { at: [x + across * size, y + up * size * Math.cos(lean) + out * Math.sin(lean), z - up * size * Math.sin(lean) + out * Math.cos(lean)], turn: [-lean, 0, 0], glow: 0.35 });
}
