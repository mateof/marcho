import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { hairCap, lock } from '../hair';
import { arm, armSkin, hand, leg, type Side, SIDES, torsoSkin } from '../limbs';
import { clamp, mix } from '../math';
import { printed } from '../prints';
import type { Point } from '../rig';
import { type Detail, Sculpt, type Station } from '../Sculpt';
import { TONES } from '../tones';
import { ankle, foot } from '../wardrobe/shoes';

const SHIRT = 0xffffff;
const NAVY = 0x1f2f7d;
const GOLD = 0xe3ae2c;
const HAIR = 0x35242a;
const STREAK = 0x6b5557;

export const BENCH_HEIGHT = 0.24;

const FACE: FaceSpec = {
  skin: 0xeba57c,
  blush: 0xe07258,
  stubble: 0x9a7672,
  jaw: 1.12,
  chin: 0.05,
  eye: { x: 0.3, y: 0.07, width: 0.19, height: 0.2, iris: 0x8a5a2c, lid: 0.42, lash: 0 },
  brow: { color: HAIR, y: 0.36, length: 0.42, thickness: 0.036, arch: 0.08, tilt: -0.02 },
  nose: { width: 0.056, height: 0.05, depth: 0.078, y: -0.15 },
  smile: { width: 0.3, curve: 0.07, skew: 0.07, y: -0.5, color: 0x7a2a34 },
};

const TRUNK: readonly Station[] = [
  { at: [0, 0.45, 0.018], x: 0.216, z: 0.186, square: 2.2 },
  { at: [0, 0.52, 0.026], x: 0.218, z: 0.196, square: 2.2 },
  { at: [0, 0.6, 0.022], x: 0.208, z: 0.182, square: 2.2 },
  { at: [0, 0.68, 0.01], x: 0.196, z: 0.158, square: 2.2 },
  { at: [0, 0.76, 0], x: 0.182, z: 0.13, square: 2.2 },
  { at: [0, 0.815, -0.002], x: 0.135, z: 0.103 },
  { at: [0, 0.85, 0], x: 0.09, z: 0.08 },
];

const CHEST = { left: 5 / 12, right: 1 / 12, low: 0.545, high: 0.812 } as const;

const shirtTrunk = (sculpt: Sculpt): void => {
  const stations: readonly Station[] = [{ at: [0, 0.47, 0.01], x: 0.15, z: 0.13 }, ...TRUNK];
  const print = printed('chest');
  sculpt.loft({
    sides: 12,
    bone: torsoSkin,
    color: SHIRT,
    shade: 0.15,
    print: (u, v) => {
      const position = v * (stations.length - 1);
      const index = Math.min(Math.floor(position), stations.length - 2);
      const height = mix(stations[index].at[1], stations[index + 1].at[1], position - index);
      return print(clamp((CHEST.left - u) / (CHEST.left - CHEST.right), 0, 1), index === 0 ? 0 : clamp((height - CHEST.low) / (CHEST.high - CHEST.low), 0, 1));
    },
    stations,
  });
};

const head = (sculpt: Sculpt): void => {
  const piece = new Sculpt(sculpt.detail);
  new FaceSculptor(piece, FACE).head().nose(0xe88b68).mouths('gap');
  hairCap(piece, {
    color: HAIR,
    streak: STREAK,
    lift: 0.012,
    crown: 0.026,
    columns: 16,
    rows: 3,
    flare: () => 0,
    line: (around) => {
      const side = Math.abs(around);
      if (side > 1.75) return -0.5;
      if (side > 1.1) return -0.12;
      return 0.74 + Math.exp(-(((side - 0.6) / 0.25) ** 2)) * 0.3;
    },
  });
  for (const [across, reach, height, thick] of [[-0.42, 0.05, 0.05, 0.07], [-0.13, 0.08, 0.085, 0.085], [0.12, 0.1, 0.1, 0.085], [0.4, 0.08, 0.06, 0.07]]) {
    const { x, y, z } = onHead(across, 0.84, 0.015);
    lock(piece, { points: [[x, y - 0.01, z], [x + reach * 0.2, y + height * 0.8, z + 0.03], [x + reach * 0.8, y + height, z - 0.07], [x + reach * 1.3, y + height * 0.8, z - 0.2]], sizes: [thick * 0.8, thick, thick * 0.75, 0], color: HAIR, tip: STREAK, front: [1, 0, 0] });
  }
  sculpt.merge(piece.scaled(0.9, [0, 0.83, 0], [0, 0.87, 0]));
  sculpt.loft({ sides: 7, bone: 'chest', color: FACE.skin, stations: [{ at: [0, 0.8, 0.012], x: 0.082, z: 0.078 }, { at: [0, 0.905, 0.012], x: 0.075, z: 0.072 }] });
};

const collar = (sculpt: Sculpt): void => {
  for (const side of SIDES) {
    const at = (share: number, down: number): Vector3 => {
      const turn = -Math.PI / 2 + share * 2.75;
      const front = Math.max(0, share - 0.5) * 2;
      const inner = new Vector3(Math.cos(turn) * 0.096, 0.878 - front * 0.066, Math.sin(turn) * 0.092 + 0.008 + front * 0.026);
      const outer = new Vector3(Math.cos(turn) * mix(0.142, 0.17, front), 0.852 - front ** 1.5 * 0.104, Math.sin(turn) * mix(0.128, 0.142, front) + 0.004);
      return inner.lerp(outer, down);
    };
    sculpt.grid({
      columns: 6,
      rows: 2,
      bone: 'chest',
      color: SHIRT,
      shade: 0.5,
      print: (u, v) => printed('collar')(u, 1 - (side > 0 ? 1 - v : v)),
      at: (u, v) => {
        const found = at(u, side > 0 ? 1 - v : v);
        found.x *= side;
        return found;
      },
    });
  }
};

const SLEEVE: readonly (readonly [x: number, y: number, size: number])[] = [[0.1, 0.795, 0.056], [0.145, 0.782, 0.074], [0.195, 0.752, 0.092], [0.245, 0.695, 0.095], [0.284, 0.64, 0.092], [0.299, 0.619, 0.08]];

const sleeve = (sculpt: Sculpt, side: Side): void => {
  const outward = side > 0 ? 0 : Math.PI;
  const stations = SLEEVE.map(([x, y, size]): Station => ({ at: [side * x, y, 0.002], x: size, z: size }));
  const print = printed('sleeve');
  sculpt.loft({
    sides: 10,
    turn: outward,
    bone: armSkin(side),
    color: SHIRT,
    shade: 0.6,
    print: (u, v) => print(clamp((u - 0.17) / 0.66, 0, 1), 1 - v),
    stations,
  });
  const [x, y, size] = SLEEVE[SLEEVE.length - 1];
  sculpt.loft({ sides: 8, bone: armSkin(side), color: 0xc9cdea, stations: [{ at: [side * (x - 0.004), y + 0.005, 0.002], x: size - 0.004, z: size - 0.004 }, { at: [side * (x - 0.02), y + 0.026, 0.002], x: 0.03, z: 0.03 }] });
};

const cabbagePatch = (sculpt: Sculpt): void => {
  const [near, far] = [SLEEVE[2], SLEEVE[4]];
  const down = new Vector3(near[0] - far[0], far[1] - near[1], 0).normalize();
  const out = new Vector3(down.y, -down.x, 0);
  const center = new Vector3(-mix(near[0], far[0], 0.52), mix(near[1], far[1], 0.52), 0.002);
  const print = printed('cabbage');
  sculpt.grid({
    columns: 9,
    rows: 1,
    bone: 'upperArmR',
    color: SHIRT,
    shade: 0.3,
    print: (u, v) => print(0.5 + Math.cos(u * Math.PI * 2) * v * 0.48, 0.5 + Math.sin(u * Math.PI * 2) * v * 0.48),
    at: (u, v) => {
      const turn = u * Math.PI * 2;
      const wrap = 1.2 + Math.cos(turn) * v * 0.42;
      return center.clone().addScaledVector(down, -Math.sin(turn) * v * 0.046).addScaledVector(out, Math.cos(wrap) * 0.102).add(new Vector3(0, 0, Math.sin(wrap) * 0.102));
    },
  });
};

const SCARF_ENDS = [NAVY, NAVY, GOLD];
const scarfColor = (share: number): Color => new Color(SCARF_ENDS[Math.round(Math.min(share, 1 - share) * 12)] ?? 0xffffff);

const raisedScarf = (sculpt: Sculpt): void => {
  sculpt.hidden('prop', [0, 1.15, 0], (piece) => {
    const half: Point[] = [[0.6, 0.8, 0.06], [0.56, 0.9, 0.07], [0.5, 1.0, 0.075], [0.455, 1.12, 0.05], [0.4, 1.32, 0.01], [0.24, 1.54, -0.03]];
    const path: Point[] = [...half, [0, 1.63, -0.04], ...half.map(([x, y, z]): Point => [-x, y, z]).reverse()];
    piece.loft({ sides: 4, turn: Math.PI / 4, front: [0, 0, 1], bone: 'chest', shade: 0.5, color: ({ v }) => scarfColor(v), stations: path.map((at, index) => ({ at, x: index === 2 || index === path.length - 3 ? 0.05 : 0.09, z: 0.016 })) });
  });
};

const restingScarf = (sculpt: Sculpt): void => {
  sculpt.vanishing('prop', [0.28, -0.02, 0.1], (piece) => {
    const path = [[0.006, 0.02], [0.012, 0.18], [0.004, 0.236], [-0.08, 0.242], [-0.14, 0.24], [-0.19, 0.238]] as const;
    piece.grid({
      columns: 1,
      rows: path.length - 1,
      relief: 'flat',
      bone: 'stand',
      color: ({ v }) => new Color([0xffffff, 0xffffff, 0xffffff, GOLD, NAVY, NAVY][Math.round(v * 5)]),
      at: (u, v) => {
        const [y, z] = path[Math.round(v * (path.length - 1))];
        return new Vector3(0.225 + u * 0.12, y, z);
      },
    });
  });
};

const trophyBucket = (sculpt: Sculpt): void => {
  const [x, z] = [-0.295, 0.045];
  sculpt.loft({
    sides: 9,
    bone: 'stand',
    color: ({ v }) => new Color(v > 0.6 ? 0xffd98a : 0xd9803c),
    stations: [{ at: [x, 0, z], x: 0.062, z: 0.062 }, { at: [x, 0.105, z], x: 0.086, z: 0.086 }, { at: [x, 0.118, z], x: 0.094, z: 0.094 }, { at: [x, 0.1, z], x: 0.074, z: 0.074 }, { at: [x, 0.04, z], x: 0, z: 0 }],
  });
  const arch: Point[] = [[x - 0.084, 0.11, z], [x - 0.055, 0.165, z], [x, 0.188, z], [x + 0.055, 0.165, z], [x + 0.084, 0.11, z]];
  sculpt.loft({ sides: 3, bone: 'stand', front: [0, 0, 1], color: 0x8a4a2a, stations: arch.map((at) => ({ at, x: 0.009, z: 0.009 })) });
};

const beltBag = (sculpt: Sculpt): void => {
  sculpt.loft({ sides: 10, bone: 'hips', color: 0xd8352f, stations: [{ at: [0, 0.402, 0.004], x: 0.19, z: 0.158, square: 2.3 }, { at: [0, 0.424, 0.004], x: 0.206, z: 0.17, square: 2.3 }, { at: [0, 0.448, 0.006], x: 0.196, z: 0.164, square: 2.3 }] });
  sculpt.blob([0.035, 0.415, 0.18], [0.082, 0.044, 0.045], 8, 4, { bone: 'hips', color: 0xe8483c });
  sculpt.box([0.035, 0.426, 0.222], [0.09, 0.011, 0.014], { bone: 'hips', color: TONES.paleGold });
  sculpt.loft({ sides: 6, bone: 'hips', front: [0, 1, 0], color: TONES.gold, stations: [{ at: [-0.09, 0.385, 0.158], x: 0.021, z: 0.021 }, { at: [-0.09, 0.385, 0.188], x: 0.021, z: 0.021 }, { at: [-0.09, 0.385, 0.189], x: 0, z: 0 }] });
  sculpt.box([-0.112, 0.396, 0.174], [0.04, 0.015, 0.02], { bone: 'hips', color: TONES.gold });
};

const bench = (sculpt: Sculpt): void => {
  for (const z of [-0.1, 0.035, 0.17]) sculpt.box([0, -0.02, z], [0.78, 0.04, 0.115], { bone: 'stand', color: z === 0.035 ? 0xc98a4e : 0xb8763f });
  for (const side of SIDES) sculpt.box([side * 0.28, -0.14, 0.035], [0.07, 0.2, 0.33], { bone: 'stand', color: 0x8d86a8 });
};

export function sculptQuico(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  head(sculpt);
  shirtTrunk(sculpt);
  collar(sculpt);
  sculpt.loft({ sides: 10, color: SHIRT, bone: 'hips', shade: 0.5, stations: [{ at: [0, 0.335, 0], x: 0.02, z: 0.09 }, { at: [0, 0.38, 0], x: 0.16, z: 0.14 }, { at: [0, 0.47, 0.004], x: 0.194, z: 0.16, square: 2.3 }] });
  beltBag(sculpt);
  for (const side of SIDES) {
    sleeve(sculpt, side);
    arm(sculpt, side, [0.052, 0.049, 0.043, 0.037, 0.02], FACE.skin, { shade: 0.6 }, 2);
    hand(sculpt, side, FACE.skin, side < 0 ? 'pointing' : 'relaxed');
    leg(sculpt, side, [[0.43, 0.092], [0.34, 0.108], [0.25, 0.118]], SHIRT);
    leg(sculpt, side, [[0.246, 0.1195], [0.266, 0.119]], NAVY);
    leg(sculpt, side, [[0.3, 0.06], [0.22, 0.058], [0.15, 0.053]], FACE.skin);
    ankle(sculpt, side, [[0.07, 0.056], [0.176, 0.061]], () => new Color(0xffffff));
    ankle(sculpt, side, [[0.168, 0.063], [0.19, 0.063]], () => new Color(NAVY));
    foot(sculpt, side, [[-0.082, 0.045, 0, 0], [-0.068, 0.045, 0.054, 0.046], [0.07, 0.046, 0.07, 0.046], [0.14, 0.038, 0.052, 0.034], [0.158, 0.035, 0, 0]], ({ y }) => new Color(y < 0.026 ? 0xfff2c4 : 0x26262f));
  }
  cabbagePatch(sculpt);
  raisedScarf(sculpt);
  restingScarf(sculpt);
  trophyBucket(sculpt);
  bench(sculpt);
  return sculpt;
}
