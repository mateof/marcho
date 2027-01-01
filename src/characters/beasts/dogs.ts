import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec } from '../face';
import { SIDES } from '../limbs';
import { type BoneSpec, HEAD, type Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { fishAt } from '../wardrobe/extras';
import { beastBones, type Frame, LEGS, resized } from './frame';

type Ear = 'up' | 'down';

interface Dog {
  size: number;
  long: number;
  coat: number;
  back: number;
  belly: number;
  spot?: number;
  collar: number;
  iris: number;
  ears: readonly [left: Ear, right: Ear];
  tail: 'bushy' | 'whip' | 'curl';
  lid: number;
  tuft?: boolean;
}

const DOGS = {
  trasno: { size: 0.92, long: 1, coat: 0xd99548, back: 0x9a5c30, belly: 0xffe3b0, collar: 0xc4263c, iris: 0x8a5a2a, ears: ['up', 'up'], tail: 'bushy', lid: 0.8 },
  faisca: { size: 0.7, long: 0.82, coat: TONES.white, back: 0xe8dff0, belly: TONES.white, spot: 0x3a2c48, collar: 0x5fc8b0, iris: 0x4a7ab0, ears: ['up', 'down'], tail: 'curl', lid: 1, tuft: true },
  roque: { size: 1.08, long: 1.12, coat: 0x6a4a5a, back: 0x4a3048, belly: 0xc99a7a, collar: TONES.gold, iris: 0xc98a2a, ears: ['down', 'down'], tail: 'whip', lid: 0.5 },
} satisfies Record<string, Dog>;

export type DogId = keyof typeof DOGS;
export const DOG_IDS = Object.keys(DOGS) as DogId[];

const frameOf = (long: number): Frame => ({
  body: [0, 0.5, 0],
  neck: [0, 0.62, 0.26 * long],
  jaw: [0, 0.76, 0.26 * long + 0.26],
  ears: [0, 0.98, 0.26 * long + 0.12],
  tail: [0, 0.6, -0.36 * long],
  leg: { x: 0.115, y: 0.42, front: 0.24 * long, back: -0.27 * long },
});

const mouthOf = ({ long, size }: Dog): Point => [0, 0.78 * size, (0.26 * long + 0.45) * size];

export const DOG_MOUTHS: Readonly<Record<DogId, Point>> = { trasno: mouthOf(DOGS.trasno), faisca: mouthOf(DOGS.faisca), roque: mouthOf(DOGS.roque) };

export const dogBones = (id: DogId): readonly BoneSpec[] => beastBones(resized(frameOf(DOGS[id].long), DOGS[id].size));

const head = (sculpt: Sculpt, dog: Dog, z: number): void => {
  const face: FaceSpec = {
    skin: dog.coat,
    blush: dog.coat,
    jaw: 0.92,
    chin: 0,
    ears: false,
    eye: { x: 0.4, y: 0.12, width: 0.25, height: 0.29, iris: dog.iris, lid: dog.lid, lash: 0 },
    brow: { color: dog.spot ?? dog.back, y: 0.53, length: 0.36, thickness: 0.032, arch: 0.08, tilt: 0 },
    nose: { width: 0, height: 0, depth: 0, y: 0 },
    smile: { width: 0, curve: 0, skew: 0, y: 0, color: 0 },
  };
  const piece = new Sculpt(sculpt.detail);
  new FaceSculptor(piece, face).head();
  sculpt.merge(piece.scaled(0.72, [HEAD.x, HEAD.y, HEAD.z], [0, 0.84, z]));
  if (dog.spot !== undefined) {
    const stain = new Color(dog.spot);
    sculpt.grid({ columns: 8, rows: 2, bone: 'head', color: () => stain, at: (u, v) => {
      const [turn, far] = [-u * Math.PI * 2, v * 0.75];
      const direction = new Vector3(0.62 + Math.cos(turn) * far * 0.5, 0.75 + Math.sin(turn) * far * 0.5, 0.05 + Math.cos(turn) * far * 0.3).normalize();
      return new Vector3(direction.x * 0.236, 0.84 + direction.y * 0.225, z + direction.z * 0.215);
    } });
  }
  const pale = new Color(dog.belly);
  sculpt.blob([0, 0.785, z + 0.24], [0.105, 0.07, 0.125], 9, 5, { bone: 'head', color: pale.getHex() });
  sculpt.blob([0, 0.835, z + 0.345], [0.048, 0.036, 0.036], 7, 4, { bone: 'head', color: TONES.outline });
  sculpt.blob([0.012, 0.858, z + 0.36], [0.014, 0.008, 0.01], 4, 2, { bone: 'head', color: 0xffffff, glow: 0.4 });
  sculpt.blob([0, 0.738, z + 0.22], [0.078, 0.032, 0.105], 8, 4, { bone: 'jaw', color: ({ y }) => new Color(y > 0.745 ? 0x7a2040 : dog.belly) });
  sculpt.hidden('tongue', [0, 0.745, z + 0.22], (tongue) => tongue.loft({ sides: 6, bone: 'jaw', front: [0, 1, 0], color: 0xff7a8a, stations: [{ at: [0.02, 0.765, z + 0.24], x: 0.04, z: 0.012 }, { at: [0.025, 0.765, z + 0.34], x: 0.045, z: 0.013 }, { at: [0.03, 0.7, z + 0.385], x: 0.045, z: 0.013 }, { at: [0.03, 0.66, z + 0.38], x: 0, z: 0 }] }));
  dog.ears.forEach((ear, index) => {
    const side = SIDES[index];
    const path: Point[] = ear === 'up' ? [[side * 0.13, 0.99, z - 0.02], [side * 0.165, 1.1, z - 0.03], [side * 0.18, 1.21, z - 0.02]] : [[side * 0.14, 1.01, z - 0.02], [side * 0.235, 1.0, z], [side * 0.28, 0.86, z + 0.02], [side * 0.27, 0.77, z + 0.03]];
    const sizes = ear === 'up' ? [0.075, 0.06, 0] : [0.05, 0.075, 0.075, 0];
    sculpt.loft({ sides: 6, bone: 'ears', front: ear === 'up' ? [0, 0, 1] : [0, 0, 1], color: ({ v }) => new Color(dog.spot ?? dog.back).lerp(new Color(dog.coat), v > 0.8 && !dog.spot ? 0.6 : 0), stations: path.map((at, step) => ({ at, x: ear === 'up' ? sizes[step] : 0.028, z: ear === 'up' ? sizes[step] * 0.45 : sizes[step] })) });
  });
  if (dog.tuft) for (const [x, lean] of [[-0.03, -0.05], [0.02, 0.01], [0.06, 0.06]]) sculpt.loft({ sides: 4, bone: 'head', color: dog.back, stations: [{ at: [x, 1.03, z + 0.06], x: 0.03, z: 0.03 }, { at: [x + lean, 1.12, z + 0.1], x: 0.022, z: 0.022 }, { at: [x + lean * 2, 1.15, z + 0.17], x: 0, z: 0 }] });
  sculpt.hidden('cloth', [0, 0.76, z + 0.24], (cloth) => {
    for (const outside of [true, false]) {
      cloth.grid({ columns: 5, rows: 3, relief: 'flat', bone: 'jaw', color: ({ u, v }) => new Color((Math.round(u * 5) + Math.round(v * 3)) % 2 ? 0x3f6fb0 : 0x6f9fd8), at: (u, v) => {
        const across = (outside ? u : 1 - u) * 2 - 1;
        const ragged = v === 0 ? (Math.round(across * 2.5) % 2) * 0.045 : 0;
        return new Vector3(across * 0.13, 0.76 - (1 - v) * 0.2 + ragged, z + 0.31 + Math.sin(across * 4) * 0.02 + (outside ? 0.006 : 0));
      } });
    }
  });
};

const trunk = (sculpt: Sculpt, dog: Dog, z: number): void => {
  const { long } = dog;
  const [coat, back, belly] = [dog.coat, dog.back, dog.belly].map((tone) => new Color(tone));
  const coatAt = ({ y }: { y: number }): Color => (y > 0.6 ? back.clone() : y < 0.42 ? belly.clone() : coat.clone());
  sculpt.loft({
    sides: 10,
    bone: 'body',
    front: [0, 1, 0],
    color: coatAt,
    stations: [{ at: [0, 0.52, -0.42 * long], x: 0, z: 0 }, { at: [0, 0.52, -0.38 * long], x: 0.12, z: 0.12 }, { at: [0, 0.51, -0.22 * long], x: 0.165, z: 0.16 }, { at: [0, 0.5, 0.04 * long], x: 0.155, z: 0.15 }, { at: [0, 0.53, 0.24 * long], x: 0.175, z: 0.185 }, { at: [0, 0.57, 0.36 * long], x: 0.1, z: 0.11 }, { at: [0, 0.57, 0.39 * long], x: 0, z: 0 }],
  });
  if (dog.spot !== undefined) sculpt.blob([-0.07, 0.6, -0.12], [0.12, 0.065, 0.13], 8, 4, { bone: 'body', color: dog.spot });
  sculpt.loft({ sides: 8, bone: 'head', front: [0, 0, 1], color: coat.getHex(), stations: [{ at: [0, 0.56, 0.22 * long], x: 0.125, z: 0.12 }, { at: [0, 0.76, z - 0.03], x: 0.12, z: 0.12 }] });
  sculpt.loft({ sides: 9, bone: 'head', front: [0, 0, 1], color: dog.collar, stations: [{ at: [0, 0.632, 0.25 * long], x: 0.125, z: 0.12 }, { at: [0, 0.655, 0.255 * long], x: 0.148, z: 0.143 }, { at: [0, 0.68, 0.265 * long], x: 0.125, z: 0.12 }] });
  sculpt.blob([0, 0.62, 0.26 * long + 0.15], [0.026, 0.03, 0.014], 6, 2, { bone: 'head', color: TONES.paleGold, glow: 0.2 });
};

const tail = (sculpt: Sculpt, dog: Dog): void => {
  const z = -0.36 * dog.long;
  const paths = {
    bushy: { points: [[0, 0.58, z], [0, 0.72, z - 0.12], [0, 0.9, z - 0.14], [0, 1.02, z - 0.07]], sizes: [0.04, 0.075, 0.08, 0] },
    whip: { points: [[0, 0.58, z], [0, 0.68, z - 0.14], [0, 0.82, z - 0.22], [0, 0.96, z - 0.24]], sizes: [0.04, 0.032, 0.024, 0] },
    curl: { points: [[0, 0.58, z], [0, 0.73, z - 0.08], [0, 0.84, z], [0, 0.77, z + 0.09], [0, 0.7, z + 0.05]], sizes: [0.04, 0.05, 0.048, 0.038, 0] },
  } as const;
  const { points, sizes } = paths[dog.tail];
  const tip = new Color(dog.belly);
  const base = new Color(dog.spot ?? dog.back);
  sculpt.loft({ sides: 6, bone: 'tail', front: [1, 0, 0], color: ({ v }) => base.clone().lerp(tip, v > 0.6 ? 1 : 0), stations: points.map((at, index) => ({ at, x: sizes[index], z: sizes[index] })) });
};

const legs = (sculpt: Sculpt, dog: Dog): void => {
  const { x, front, back } = frameOf(dog.long).leg;
  LEGS.forEach((bone, index) => {
    const at = [index % 2 ? -x : x, index < 2 ? front : back] as const;
    const thick = index < 2 ? 0.062 : 0.074;
    sculpt.loft({ sides: 6, bone, color: ({ v }) => new Color(v < 0.4 ? dog.belly : dog.coat), stations: [{ at: [at[0], 0.03, at[1]], x: 0.045, z: 0.045 }, { at: [at[0], 0.16, at[1]], x: 0.045, z: 0.045 }, { at: [at[0], 0.32, at[1]], x: thick, z: thick * 1.2 }, { at: [at[0] * 0.8, 0.5, at[1]], x: thick * 0.8, z: thick }] });
    sculpt.blob([at[0], 0.036, at[1] + 0.03], [0.06, 0.036, 0.078], 7, 3, { bone, color: dog.belly });
  });
};

export function sculptDog(id: DogId, detail?: Detail): Sculpt {
  const dog: Dog = DOGS[id];
  const sculpt = new Sculpt(detail);
  const z = 0.26 * dog.long + 0.13;
  trunk(sculpt, dog, z);
  head(sculpt, dog, z);
  tail(sculpt, dog);
  legs(sculpt, dog);
  sculpt.hidden('meal', [0, 0.01, z + 0.27], (meal) => {
    const dish = new Sculpt(sculpt.detail);
    for (const [x, tone] of [[-0.06, 0x6fa3d8], [0.05, 0x8fc0e8]]) fishAt(dish, 'ground', [x, 0.05, z + 0.27], x * 4, 0.9, tone);
    for (let index = 0; index < dish.data.positions.length; index += 3) {
      const [y, depth] = [dish.data.positions[index + 1], dish.data.positions[index + 2]];
      dish.data.positions[index + 1] = 0.05 - (depth - z - 0.27);
      dish.data.positions[index + 2] = z + 0.27 + (y - 0.05);
      const normalY = dish.data.normals[index + 1];
      dish.data.normals[index + 1] = -dish.data.normals[index + 2];
      dish.data.normals[index + 2] = normalY;
    }
    meal.merge(dish);
  });
  return sculpt.scaled(dog.size, [0, 0, 0], [0, 0, 0]);
}
