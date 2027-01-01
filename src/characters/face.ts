import { Color, Vector3 } from 'three';
import { smooth } from './math';
import { HEAD, type Point } from './rig';
import { type Finish, loftSurface, type Sculpt, type Station, type Surface } from './Sculpt';
import type { Mouth } from './morphs';
import { TONES } from './tones';

const SIZE = { x: 0.315, y: 0.3, z: 0.285 } as const;
const INSIDE = 0.12;
const NAPE = 0.03;
const WHITE = TONES.white;
const LINE = TONES.outline;
const EYE_CUTS = 2;
const LID_RAISE = 0.016;

export interface FaceSpec {
  skin: number;
  blush: number;
  jaw?: number;
  chin?: number;
  eye: { x: number; y: number; width: number; height: number; iris: number; lid: number; lash: number; shadow?: number };
  brow: { color: number; y: number; length: number; thickness: number; arch: number; tilt: number };
  nose: { width: number; height: number; depth: number; y: number };
  smile: { width: number; curve: number; skew: number; y: number; color: number };
  freckles?: number;
  stubble?: number;
  ears?: boolean;
  lips?: number;
}

const bump = (value: number, center: number, width: number): number => Math.exp(-(((value - center) / width) ** 2));

export function headRadius(direction: Vector3, { jaw = 1, chin = 0 }: Pick<FaceSpec, 'jaw' | 'chin'> = {}): number {
  const { x, y, z } = direction;
  const round = 1 / Math.hypot(x / SIZE.x, y / SIZE.y, z / SIZE.z);
  const front = Math.max(0, z);
  const cheeks = bump(Math.abs(x), 0.62, 0.32) * bump(y, -0.38, 0.34) * (0.35 + front) * 0.03;
  const low = Math.max(0, -y - 0.15);
  const point = bump(x, 0, 0.35) * bump(y, -0.75, 0.3) * front * chin;
  return round * (1 + (jaw - 1) * low) + cheeks + point - Math.max(0, -z) * NAPE;
}

export function onHead(across: number, up: number, lift: number, face?: Pick<FaceSpec, 'jaw' | 'chin'>): Vector3 {
  const direction = new Vector3(Math.sin(across) * Math.cos(up), Math.sin(up), Math.cos(across) * Math.cos(up));
  const radius = headRadius(direction, face) + lift;
  return direction.multiplyScalar(radius).add(new Vector3(HEAD.x, HEAD.y, HEAD.z));
}

export function pointsOnFace(spots: readonly (readonly [across: number, up: number, lift: number])[], face?: FaceSpec, side = 1): Point[] {
  return spots.map(([across, up, lift]) => {
    const { x, y, z } = onHead(side * across, up, lift, face);
    return [x, y, z];
  });
}

type Lift = (across: number, up: number) => number;
type Glance = readonly [across: number, up: number, scale: number, sink?: Lift];
type Flat = (u: number, v: number) => readonly [across: number, up: number, lift: number];

export class FaceSculptor {
  constructor(
    private readonly sculpt: Sculpt,
    private readonly face: FaceSpec,
  ) {}

  private get lips(): number {
    return this.face.lips ?? 0;
  }

  private bent(flat: Flat): Surface {
    return (u, v) => onHead(...flat(u, v), this.face);
  }

  private inside(across: number, up: number): Surface {
    return () => onHead(across, up, -INSIDE, this.face);
  }

  private disc(
    center: readonly [number, number],
    size: readonly [number, number],
    lift: (across: number, up: number) => number,
    corners: number,
    rings: number,
    finish: Omit<Finish, 'bone' | 'morphs'>,
    moves: Record<string, Glance> = {},
    hide: readonly string[] = [],
  ): void {
    const shape = (shift: readonly [number, number], scale: number, sink: Lift = () => 0): Surface =>
      this.bent((u, v) => {
        const turn = u * Math.PI * 2;
        const across = center[0] + shift[0] + Math.cos(turn) * size[0] * v * scale;
        const up = center[1] + shift[1] + Math.sin(turn) * size[1] * v * scale;
        return [across, up, lift(across, up) - sink(across, up)];
      });
    const morphs: Record<string, Surface> = {};
    for (const [name, [x, y, scale, sink]] of Object.entries(moves)) morphs[name] = shape([x, y], scale, sink);
    for (const name of hide) morphs[name] = this.inside(...center);
    this.sculpt.grid({ ...finish, bone: 'head', columns: corners, rows: rings, leastCuts: EYE_CUTS, at: shape([0, 0], 1), morphs });
  }

  head(): this {
    const { skin, blush, eye, stubble = skin } = this.face;
    const beard = new Color(stubble);
    const base = new Color(skin);
    const rosy = new Color(blush);
    this.sculpt.grid({
      columns: 16,
      rows: 8,
      bone: 'head',
      shade: 0.3,
      color: ({ x, y, z }) => {
        const local = [Math.abs(x - HEAD.x), y - HEAD.y, z - HEAD.z];
        const cheek = Math.exp(-(((local[0] - 0.19) / 0.085) ** 2) - ((local[1] + 0.085) / 0.075) ** 2);
        return base.clone().lerp(rosy, local[2] > 0 ? cheek * 0.75 : 0).lerp(beard, smooth(-0.05, -0.13, local[1]) * smooth(-0.14, 0.02, local[2]));
      },
      at: (u, v) => {
        const turn = u * Math.PI * 2;
        const rise = (v - 0.5) * Math.PI;
        const ring = v === 0 || v === 1 ? 0 : Math.cos(rise);
        const direction = new Vector3(Math.cos(turn) * ring, Math.sin(rise), Math.sin(turn) * ring);
        return direction.multiplyScalar(headRadius(direction, this.face)).add(new Vector3(HEAD.x, HEAD.y, HEAD.z));
      },
    });
    for (const side of [-1, 1]) {
      if (this.face.ears !== false) this.sculpt.blob([side * 0.312, HEAD.y - 0.035, HEAD.z - 0.01], [0.035, 0.065, 0.045], 5, 3, { color: skin, bone: 'head', shade: 0.5 });
      this.eye(side, eye);
      this.brow(side);
    }
    return this;
  }

  private dome(side: number, extra: number): (across: number, up: number) => number {
    const { x, y, width, height } = this.face.eye;
    return (across, up) => {
      const far = ((across - side * x) / width) ** 2 + ((up - y) / height) ** 2;
      return 0.004 + Math.max(0, 1 - far) * 0.02 + extra;
    };
  }

  private eye(side: number, { x, y, width, height, iris, lid, lash, shadow }: FaceSpec['eye']): void {
    const at = [side * x, y] as const;
    const swirl = ['spiral'];
    const glance = (dx: number, dy: number, scale = 1, sink?: Lift): Glance => [dx * width, dy * height, scale, sink];
    const flatten = (extra: number): Lift => (across, up) => this.dome(side, extra)(across, up) * 0.8;
    const press = { blink: glance(0, 0, 1, flatten(-0.004)) };
    this.disc(at, [width * 1.07, height * 1.06], this.dome(side, -0.002), 12, 1, { color: LINE, shade: 0 }, press);
    this.disc(at, [width, height], this.dome(side, 0.002), 12, 2, { color: WHITE, shade: 0.25 }, press);
    const inward = -side * width * 0.1;
    const moves = { lookX: glance(0.24, 0), lookY: glance(0, 0.2), wide: glance(0, 0, 0.62), blink: glance(0, -0.12, 0.85, flatten(-0.002)) };
    const dark = new Color(iris).multiplyScalar(0.55);
    const light = new Color(iris);
    const middle = [at[0] + inward, y - height * 0.04] as const;
    const pupil = (dx: number, dy: number): readonly [number, number] => [middle[0] + dx * width, middle[1] + dy * height];
    this.disc(middle, [width * 0.84, height * 0.84], this.dome(side, 0.008), 12, 1, { color: ({ y: up }) => dark.clone().lerp(light, up < HEAD.y + 0.02 ? 1.25 : 0.3), shade: 0 }, moves, swirl);
    this.disc(middle, [width * 0.52, height * 0.55], this.dome(side, 0.013), 10, 1, { color: 0x140a1c, shade: 0 }, moves, swirl);
    const shine = { lookX: glance(0.2, 0), lookY: glance(0, 0.16), wide: glance(-0.06, -0.08, 0.75), blink: glance(0, -0.3, 0.7, flatten(0.004)) };
    this.disc(pupil(0.28, 0.34), [width * 0.25, height * 0.24], this.dome(side, 0.018), 7, 1, { color: WHITE, shade: 0, glow: 0.7 }, shine, swirl);
    this.disc(pupil(-0.26, -0.3), [width * 0.12, height * 0.11], this.dome(side, 0.018), 4, 1, { color: WHITE, shade: 0, glow: 0.5 }, shine, swirl);
    this.lid(side, lid, shadow ?? this.face.skin, lash);
    this.swirl(side);
  }

  private lid(side: number, rest: number, color: number, lash: number): void {
    const { x, y, width, height } = this.face.eye;
    const cover = this.dome(side, 0.022);
    const edge = (across: number): number => Math.sqrt(Math.max(0, 1 - across * across));
    const low = (across: number, level: number): number => {
      const top = edge(across) * 1.12;
      return Math.min(Math.max(level + (1 - across * across) * 0.1, -top), top);
    };
    const lids = (level: number, raise = 0): Surface =>
      this.bent((u, v) => {
        const across = -Math.cos(u * Math.PI);
        const top = edge(across) * 1.12;
        const up = top + (low(across, level) - top) * v;
        const place = [side * x + across * width * 1.1, y + up * height] as const;
        return [...place, cover(...place) + raise];
      });
    const lashes = (level: number, raise = 0): Surface =>
      this.bent((u, v) => {
        const across = -Math.cos(u * Math.PI);
        const wing = Math.max(0, across * side) ** 3 * lash;
        const place = [side * x + across * width * (1.1 + wing * 0.22), y + (low(across, level) - (1 - v) * 0.02 + v * -0.11 + wing * 0.3) * height] as const;
        return [...place, cover(...place) + raise + 0.004 + wing * 0.01];
      });
    this.sculpt.grid({ columns: 6, rows: 2, leastCuts: EYE_CUTS, bone: 'head', color, shade: 0.4, at: lids(rest), morphs: { blink: lids(-0.86, LID_RAISE), wide: lids(1.05) } });
    this.sculpt.grid({ columns: 8, rows: 1, leastCuts: EYE_CUTS, bone: 'head', color: LINE, shade: 0, at: lashes(rest), morphs: { blink: lashes(-0.86, LID_RAISE), wide: lashes(1.05) } });
  }

  private swirl(side: number): void {
    const { x, y, width, height } = this.face.eye;
    const lift = this.dome(side, 0.012);
    const ribbon = this.bent((u, v) => {
      const turn = u * Math.PI * 4.2;
      const far = 0.1 + u * 0.72 + (v - 0.5) * 0.17;
      const across = side * x + side * Math.cos(turn) * width * far;
      const up = y + Math.sin(turn) * height * far;
      return [across, up, lift(across, up)];
    });
    const flipped: Surface = (u, v) => ribbon(u, side > 0 ? v : 1 - v);
    this.sculpt.grid({ columns: 16, rows: 1, relief: 'flat', bone: 'head', color: 0x5b3a8c, shade: 0, at: this.inside(side * x, y), morphs: { spiral: flipped } });
  }

  private brow(side: number): void {
    const { color, y, length, thickness, arch, tilt } = this.face.brow;
    const { x } = this.face.eye;
    const drawn = (rise: number, slope: number): Surface => {
      const stations: Station[] = [0, 0.3, 0.68, 1].map((share) => {
        const across = side * (x - length * 0.5 + share * length);
        const curve = (1 - (share * 2 - 1) ** 2) * arch;
        const { x: px, y: py, z: pz } = onHead(across, y + rise + curve + (share - 0.5) * (slope + tilt), 0.02, this.face);
        const thick = thickness * [0.72, 1.05, 0.95, 0.3][Math.round(share * 3)];
        return { at: [px, py, pz], x: thick, z: thick * 0.75 };
      });
      return loftSurface(stations, [0, 0.3, 1], 0, this.sculpt.curved);
    };
    this.sculpt.grid({
      columns: 4,
      rows: 3,
      bone: 'head',
      color,
      shade: 0.6,
      at: drawn(0, 0),
      morphs: {
        browUp: drawn(0.08, 0),
        browAngry: drawn(-0.07, 0.2),
        browSad: drawn(0.06, -0.24),
        browSkew: side < 0 ? drawn(0.11, 0.08) : drawn(-0.05, 0.05),
      },
    });
  }

  nose(color = this.face.skin): this {
    const { width, height, depth, y } = this.face.nose;
    const tip = onHead(0, y, depth * 0.42, this.face);
    const warm = new Color(color).lerp(new Color(this.face.blush), 0.35);
    this.sculpt.blob([tip.x, tip.y, tip.z], [width, height, depth], 7, 4, { color: () => warm, bone: 'head', shade: 0.4 });
    return this;
  }

  freckles(): this {
    const { freckles } = this.face;
    if (freckles === undefined) return this;
    for (const [across, up] of [[0.5, -0.31], [0.63, -0.22], [0.7, -0.35]]) {
      for (const side of [-1, 1]) {
        this.disc([side * across, up], [0.02, 0.02], () => 0.003, 4, 1, { color: freckles, shade: 0 });
      }
    }
    return this;
  }

  mouths(teeth: 'even' | 'gap' = 'even'): this {
    const { y } = this.face.smile;
    this.smile(['effort', 'scare', 'dizzy', 'laugh']);
    this.laugh(teeth);
    this.shape('scare', [0, y - 0.02], [0.105, 0.15], 0.006, 0x3d1026, 10);
    this.shape('scare', [0, y - 0.09], [0.07, 0.065], 0.01, 0xe8606e, 6);
    this.effort();
    this.dizzy();
    return this;
  }

  smile(hiddenBy: readonly Mouth[] = []): this {
    const { width, curve, skew, y, color } = this.face.smile;
    const smile: Surface = (u, v) => {
      const stations: Station[] = Array.from({ length: 6 }, (_, index) => {
        const share = index / 5;
        const side = share * 2 - 1;
        const { x, y: up, z } = onHead(side * width, y + side * side * curve + side * skew, 0.004 + this.lips, this.face);
        const thick = 0.0095 * (1 - Math.abs(side) ** 4 * 0.45);
        return { at: [x, up, z], x: thick, z: thick };
      });
      return loftSurface(stations, [0, 0, 1], 0, this.sculpt.curved)(u, v);
    };
    const gone = this.inside(0, y);
    this.sculpt.grid({
      columns: 3,
      rows: 5,
      bone: 'head',
      color,
      shade: 0,
      at: smile,
      morphs: Object.fromEntries(hiddenBy.map((name) => [name, gone])),
    });
    return this;
  }

  private shape(name: Mouth, center: readonly [number, number], size: readonly [number, number], lift: number, color: number, corners: number): void {
    const at = this.bent((u, v) => {
      const turn = u * Math.PI * 2;
      return [center[0] + Math.cos(turn) * size[0] * v, center[1] + Math.sin(turn) * size[1] * v, lift + this.lips];
    });
    this.sculpt.grid({ columns: corners, rows: 1, bone: 'head', color, shade: 0, at: this.inside(...center), morphs: { [name]: at } });
  }

  private band(name: Mouth, columns: number, lift: number, color: number, top: (across: number) => number, bottom: (across: number) => number, width: number): void {
    const { y } = this.face.smile;
    const at = this.bent((u, v) => {
      const across = u * 2 - 1;
      return [across * width, y + top(across) + (bottom(across) - top(across)) * v, lift + this.lips];
    });
    this.sculpt.grid({ columns, rows: 1, bone: 'head', color, shade: 0, at: this.inside(0, y), morphs: { [name]: at } });
  }

  private laugh(teeth: 'even' | 'gap'): void {
    const width = this.face.smile.width * 1.12;
    const top = (across: number): number => 0.045 + across * across * 0.075;
    const bottom = (across: number): number => top(across) - Math.sqrt(Math.max(0, 1 - across * across)) * 0.3;
    this.band('laugh', 8, 0.006, 0x4a1230, top, bottom, width);
    this.band('laugh', 4, 0.009, 0xe8606e, (across) => bottom(across * 0.62) + 0.115 * Math.sqrt(1 - across * across), (across) => bottom(across * 0.62) + 0.012, width * 0.62);
    const tooth = (from: number, to: number, columns: number): void => {
      const { y } = this.face.smile;
      const at = this.bent((u, v) => {
        const across = from + (to - from) * u;
        return [across * width, y + top(across) - 0.008 - v * 0.075 * (1 - across * across * 0.6), 0.011 + this.lips];
      });
      this.sculpt.grid({ columns, rows: 1, bone: 'head', color: WHITE, shade: 0, at: this.inside(0, y), morphs: { laugh: at } });
    };
    if (teeth === 'even') tooth(-0.78, 0.78, 4);
    else {
      tooth(-0.76, -0.1, 2);
      tooth(0.1, 0.76, 2);
    }
  }

  private effort(): void {
    const { width } = this.face.smile;
    const half = (size: number) => (across: number): number => size * (1 - across ** 4 * 0.45);
    this.band('effort', 4, 0.006, LINE, half(0.085), (across) => -half(0.085)(across), width * 0.86);
    this.band('effort', 2, 0.01, WHITE, half(0.055), () => 0.008, width * 0.72);
    this.band('effort', 2, 0.01, WHITE, () => -0.008, (across) => -half(0.055)(across), width * 0.72);
  }

  private dizzy(): void {
    const wave = (across: number): number => Math.sin(across * Math.PI * 2.5) * 0.04;
    this.band('dizzy', 10, 0.008, LINE, (across) => wave(across) + 0.018, (across) => wave(across) - 0.018, this.face.smile.width * 0.95);
  }
}
