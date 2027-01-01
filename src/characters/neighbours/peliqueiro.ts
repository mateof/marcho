import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { belt, dressedArm, FRONT, leg, patch, SIDES, skirtSkin, torso } from '../limbs';
import type { Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { ankle, foot } from '../wardrobe/shoes';

const GOLD = TONES.gold;
const RED = 0xd23a3a;
const YARN = [0xff7a4a, 0x5fc8b0, TONES.gold, 0xe86a9a];

const FACE: FaceSpec = {
  skin: 0xf8d3b0,
  blush: 0xf49a8a,
  jaw: 0.98,
  chin: 0.02,
  ears: false,
  eye: { x: 0.33, y: 0.03, width: 0.2, height: 0.21, iris: 0x7a5230, lid: 0.72, lash: 0 },
  brow: { color: 0x7a4a9a, y: 0.36, length: 0.4, thickness: 0.026, arch: 0.13, tilt: -0.1 },
  nose: { width: 0.042, height: 0.05, depth: 0.05, y: -0.13 },
  smile: { width: 0.26, curve: 0.13, skew: 0, y: -0.6, color: 0xb0304a },
};

const yarnMask = (sculpt: Sculpt): void => {
  for (const side of SIDES) {
    const cheek = onHead(side * 0.68, -0.3, 0.012, FACE);
    sculpt.blob([cheek.x, cheek.y, cheek.z], [0.068, 0.064, 0.05], 7, 4, { bone: 'head', glow: 0.1, color: ({ u, v }) => new Color(YARN[0]).lerp(new Color(0xffb38a), (Math.round(u * 7 + v * 4) % 2) * 0.7) });
    const curl = Array.from({ length: 9 }, (_, index) => {
      if (index === 0) return onHead(side * 0.03, -0.35, 0.03, FACE);
      const share = (index - 1) / 7;
      const turn = -Math.PI * 0.5 + share * Math.PI * 2.5;
      const far = 0.15 * (1 - share * 0.68);
      return onHead(side * (0.34 + Math.cos(turn) * far), -0.31 + Math.sin(turn) * far, 0.05, FACE);
    });
    sculpt.loft({ sides: 4, bone: 'head', front: [0, 0, 1], color: ({ v }) => new Color(0x7a4a9a).lerp(new Color(0xc49af0), (Math.round(v * 8) % 2) * 0.7), stations: curl.map(({ x, y, z }, index) => ({ at: [x, y, z] as const, x: index === 8 ? 0.008 : 0.022, z: index === 8 ? 0.008 : 0.02 })) });
  }
};

const crab = (sculpt: Sculpt): void => {
  const [y, z] = [1.62, 0.215];
  sculpt.blob([0, y, z], [0.12, 0.09, 0.035], 9, 4, { bone: 'head', color: ({ v }) => new Color(0xf2603a).lerp(new Color(0xffa06a), v > 0.6 ? 0.8 : 0) });
  for (const side of SIDES) {
    sculpt.blob([side * 0.04, y + 0.03, z + 0.034], [0.02, 0.024, 0.012], 6, 2, { bone: 'head', color: TONES.outline });
    for (const drop of [0, 1, 2]) {
      const points: Point[] = [[side * 0.09, y - drop * 0.03, z], [side * 0.17, y + 0.045 - drop * 0.055, z], [side * 0.2, y - 0.03 - drop * 0.05, z]];
      sculpt.loft({ sides: 3, bone: 'head', front: [0, 0, 1], color: 0xd9482a, stations: points.map((at, index) => ({ at, x: [0.016, 0.014, 0][index], z: [0.014, 0.012, 0][index] })) });
    }
  }
  const crown = (outside: boolean) => (u: number, v: number): Vector3 => {
    const side = (outside ? u : 1 - u) * 2 - 1;
    const spike = Math.round((side + 1) * 3) % 2 ? 0.075 : 0.03;
    return new Vector3(side * 0.075, y + 0.075 + v * spike, z + 0.012 + (outside ? 0.004 : 0));
  };
  for (const outside of [true, false]) sculpt.grid({ columns: 6, rows: 1, relief: 'flat', bone: 'head', color: GOLD, glow: 0.25, at: crown(outside) });
};

const mitre = (sculpt: Sculpt): void => {
  const face = (outside: boolean) => (u: number, v: number): Vector3 => {
    const side = (outside ? 1 - u : u) * 2 - 1;
    const wide = 0.3 + Math.sin(v * Math.PI * 0.75) * 0.075 - v * v * 0.05;
    const top = 1.27 + v * (0.66 - side * side * 0.26);
    return new Vector3(side * wide, top, 0.2 - v * 0.05 - side * side * 0.12 + (outside ? 0.012 : -0.02));
  };
  const paint = ({ u, v }: { u: number; v: number }): Color => {
    const side = Math.abs(u * 2 - 1);
    if (v > 0.88 || side > 0.9 || v < 0.05) return new Color(GOLD);
    return new Color(0x2f8fb8).lerp(new Color(0x7fd0e0), v * 0.6);
  };
  for (const outside of [true, false]) sculpt.grid({ columns: 8, rows: 5, bone: 'head', color: outside ? paint : 0x7a2f4a, at: face(outside) });
  for (const [share, tone] of [[-1, 0], [-0.62, 1], [-0.22, 2], [0.22, 3], [0.62, 0], [1, 1]] as const) sculpt.blob([share * 0.31, 1.93 - share * share * 0.26, 0.13 - share * share * 0.1], [0.048, 0.048, 0.048], 6, 3, { bone: 'head', color: YARN[tone] });
  crab(sculpt);
  const pelt = new Color(0x8a5a40);
  sculpt.grid({
    columns: 12,
    rows: 4,
    bone: 'head',
    color: ({ u, v }) => pelt.clone().lerp(new Color(0xc9986a), (Math.round(u * 12 + v * 4) % 2) * 0.5),
    at: (u, v) => {
      const around = Math.PI - u * Math.PI * 2;
      const back = Math.min(1, Math.max(0, (Math.abs(around) - 0.7) / 0.5));
      const low = 0.62 - back * 1.25;
      return onHead(around, low + (Math.PI / 2 - low) * v, 0.045 + (Math.round(u * 12) % 2) * 0.012);
    },
  });
};

const cape = (sculpt: Sculpt): void => {
  const tones = [0xf4f0ff, 0xff8ab0, 0x5fc8b0, GOLD];
  sculpt.loft({
    sides: 16,
    bone: 'chest',
    color: ({ u, v }) => (v < 0.05 ? new Color(GOLD) : new Color(tones[Math.round(u * 16) % 4])),
    stations: [{ at: [0, 0.6, 0], x: 0.27, z: 0.22 }, { at: [0, 0.7, 0], x: 0.245, z: 0.19 }, { at: [0, 0.79, 0], x: 0.195, z: 0.15 }, { at: [0, 0.86, 0], x: 0.11, z: 0.1 }],
  });
};

const bells = (sculpt: Sculpt): void => {
  belt(sculpt, [0.44, 0.545], 0.032, RED);
  for (let index = 0; index < 6; index++) {
    const turn = Math.PI * (1.08 + (index / 5) * 0.84);
    const [x, z] = [Math.cos(turn) * 0.25, Math.sin(turn) * 0.235];
    sculpt.loft({ sides: 6, bone: 'skirt', color: ({ v }) => new Color(v < 0.05 ? 0xfff0b0 : 0xc98a2a), stations: [{ at: [x, 0.31, z], x: 0.052, z: 0.04 }, { at: [x, 0.42, z], x: 0.045, z: 0.036 }, { at: [x * 0.92, 0.47, z * 0.92], x: 0, z: 0 }] });
    sculpt.blob([x, 0.3, z], [0.02, 0.026, 0.02], 4, 2, { bone: 'skirt', color: 0x4a3040 });
  }
};

const breeches = (sculpt: Sculpt): void => {
  const fringes = [TONES.white, 0xff8ab0, TONES.white, 0x5fc8b0, TONES.white];
  sculpt.blob([0, 0.42, 0], [0.19, 0.095, 0.156], 10, 2, { bone: 'hips', color: TONES.white });
  for (const side of SIDES) {
    leg(sculpt, side, [[0.43, 0.095], [0.385, 0.108], [0.34, 0.098], [0.3, 0.112], [0.25, 0.098], [0.215, 0.1], [0.2, 0.07]], ({ v }) => new Color(fringes[Math.round(v * 6) % 5]));
    leg(sculpt, side, [[0.21, 0.066], [0.1, 0.056]], TONES.white);
    ankle(sculpt, side, [[0.05, 0.056], [0.12, 0.062]], () => new Color(0x2a1a30));
    foot(sculpt, side, [[-0.078, 0.042, 0, 0], [-0.065, 0.042, 0.05, 0.042], [0.07, 0.042, 0.066, 0.042], [0.145, 0.036, 0.048, 0.032], [0.16, 0.034, 0, 0]], ({ y }) => new Color(y < 0.02 ? TONES.brass : 0x2a1a30));
  }
};

const ribbonWhip = (sculpt: Sculpt): void => {
  sculpt.loft({ sides: 5, bone: 'held', color: ({ v }) => new Color(Math.round(v * 4) % 2 ? GOLD : 0x7a4526), stations: Array.from({ length: 5 }, (_, index) => ({ at: [0.392, 0.52 - index * 0.075, 0.034] as const, x: 0.02, z: 0.02 })) });
  sculpt.loft({ sides: 4, bone: 'held', color: ({ v }) => new Color(0xf4f0ff).lerp(new Color(0xff8ab0), v), stations: [{ at: [0.392, 0.225, 0.034], x: 0.03, z: 0.01 }, { at: [0.4, 0.13, 0.05], x: 0.045, z: 0.01 }, { at: [0.41, 0.06, 0.09], x: 0.05, z: 0.01 }, { at: [0.41, 0.05, 0.12], x: 0, z: 0 }] });
};

export function sculptPeliqueiro(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  new FaceSculptor(sculpt, FACE).head().nose(0xf08a6a).smile();
  yarnMask(sculpt);
  mitre(sculpt);
  torso(sculpt, 0x3a4fa0, { from: 1, lift: 0.004 });
  patch(sculpt, [FRONT - 0.09, FRONT + 0.09], [0.56, 0.78], 0.02, 2, 1, { color: TONES.white });
  breeches(sculpt);
  cape(sculpt);
  bells(sculpt);
  sculpt.grid({ columns: 1, rows: 2, bone: skirtSkin, color: ({ v }) => new Color(v < 0.1 ? GOLD : RED), at: (u, v) => new Vector3(0.09 + u * 0.075, 0.25 + v * 0.24, 0.215 - v * 0.02) });
  for (const side of SIDES) {
    dressedArm(sculpt, side, { sleeve: [0.062, 0.08, 0.078, 0.066, 0.058], cloth: ({ v }) => new Color(v > 0.9 ? GOLD : 0x3a4fa0), wrist: [0.05, 0.04, 0.02], skin: TONES.white, pose: side > 0 ? 'fist' : 'relaxed' });
  }
  ribbonWhip(sculpt);
  return sculpt;
}
