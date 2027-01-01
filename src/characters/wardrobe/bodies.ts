import { Color, Vector3 } from 'three';
import { arm, belt, cloakSkin, FRONT, leg, patch, SIDES, skirtSkin, torso, torsoAt, torsoSkin } from '../limbs';
import { TAU } from '../math';
import { printed } from '../prints';
import type { Sculpt, Surface } from '../Sculpt';
import type { BodyId, BodyPiece, Mend } from './pieces';
import { TONES } from '../tones';

export function strap(sculpt: Sculpt, from: readonly [turn: number, height: number], to: readonly [turn: number, height: number], width: number, lift: number, color: number, rows = 4): void {
  sculpt.grid({
    columns: 1,
    rows,
    color,
    bone: torsoSkin,
    at: (u, v) => {
      const across = (u - 0.5) * width;
      const turn = from[0] + (to[0] - from[0]) * v;
      const height = from[1] + (to[1] - from[1]) * v;
      const slope = Math.atan2(to[1] - from[1], (to[0] - from[0]) * TAU * 0.16);
      const shifted = torsoAt(turn - (Math.sin(slope) * across) / (TAU * 0.16), height + Math.cos(slope) * across, lift);
      return shifted;
    },
  });
}

export const skirtBell = (sculpt: Sculpt, sizes: readonly (readonly [height: number, x: number, z: number])[], color: Parameters<Sculpt['loft']>[0]['color'], sides = 12, extra: Partial<Parameters<Sculpt['loft']>[0]> = {}): void => {
  sculpt.loft({ sides, bone: skirtSkin, color, ...extra, stations: sizes.map(([y, x, z]) => ({ at: [0, y, 0] as const, x, z })) });
};

const apron = (u: number, v: number, lift: number): Vector3 => {
  const turn = (u * 0.62 - 0.06) * TAU;
  const drop = 1 - v;
  const wave = Math.sin(u * Math.PI * 5) * 0.012 * drop + lift;
  return new Vector3(Math.cos(turn) * (0.192 + drop * 0.075 + wave), 0.53 - drop * 0.29, Math.sin(turn) * (0.16 + drop * 0.1 + wave));
};

const REAR = FRONT + 0.4;
const SEAT: Mend = { turn: REAR, height: 0.4, x: 0.196, z: 0.168, slope: 0, bone: 'hips' };

const farmer: BodyPiece = {
  belly: 0.19,
  spine: 0.15,
  mend: { turn: FRONT - 0.21, height: 0.33, x: 0.25, z: 0.235, slope: 0.3, bone: skirtSkin },
  build(sculpt, skin) {
    const plaid = 0xffffff;
    torso(sculpt, plaid, { from: 1, print: printed('plaid') });
    sculpt.blob([0, 0.42, 0], [0.18, 0.09, 0.148], 10, 2, { color: 0x34507a, bone: 'hips' });
    for (const side of SIDES) {
      leg(sculpt, side, [[0.43, 0.088], [0.23, 0.086], [0.145, 0.086]], 0x34507a);
      leg(sculpt, side, [[0.126, 0.084], [0.148, 0.103], [0.182, 0.083]], 0x7f9fcc);
      arm(sculpt, side, [0.062, 0.078, 0.079, 0.07], plaid, { print: printed('plaid', 0.7, 0.6) });
      arm(sculpt, side, [0.042, 0.036, 0.034, 0.02], skin, {}, 3);
      const cuff = side > 0 ? 'foreArmL' : 'foreArmR';
      sculpt.loft({ sides: 6, bone: cuff, color: TONES.cream, stations: [{ at: [0.302 * side, 0.622, 0.005], x: 0.079, z: 0.079 }, { at: [0.32 * side, 0.584, 0.01], x: 0.07, z: 0.07 }, { at: [0.321 * side, 0.58, 0.01], x: 0.04, z: 0.04 }] });
      sculpt.loft({ sides: 4, bone: 'chest', color: TONES.cream, front: [0, 0, 1], stations: [{ at: [0.082 * side, 0.862, 0.02], x: 0.02, z: 0.012 }, { at: [0.072 * side, 0.835, 0.09], x: 0.036, z: 0.013 }, { at: [0.03 * side, 0.79, 0.118], x: 0.006, z: 0.008 }] });
    }
    const green = new Color(0x5a9a45);
    const deep = new Color(0x3a7038);
    sculpt.grid({ columns: 9, rows: 2, bone: skirtSkin, color: ({ v, u }) => green.clone().lerp(deep, (v < 0.05 ? 0.6 : 0) + (Math.round(u * 9) % 2) * 0.14), at: (u, v) => apron(u, v, 0) });
    patch(sculpt, [FRONT - 0.105, FRONT + 0.105], [0.51, 0.745], 0.012, 3, 2, { color: ({ v }) => green.clone().lerp(deep, v > 0.95 ? 0.7 : 0) });
    belt(sculpt, [0.505, 0.55], 0.024, 0x2f5f34);
    for (const side of SIDES) strap(sculpt, [FRONT + side * 0.085, 0.735], [FRONT + side * 0.1, 0.83], 0.034, 0.016, 0x3a7038, 2);
    sculpt.grid({ columns: 1, rows: 2, bone: 'skirt', shade: 0.5, color: ({ v }) => new Color(v > 0.8 ? TONES.cream : 0xffd36b), at: (u, v) => apron(0.57 + u * 0.11, 0.28 + v * 0.34, 0.014) });
    const peek = apron(0.62, 0.64, 0.004);
    sculpt.blob([peek.x, peek.y, peek.z], [0.04, 0.032, 0.02], 6, 3, { bone: 'skirt', color: 0xd9a35c });
  },
};

const witch: BodyPiece = {
  belly: 0.185,
  spine: 0.235,
  mend: { turn: FRONT - 0.09, height: 0.36, x: 0.212, z: 0.186, slope: 0.22, bone: skirtSkin },
  build(sculpt, skin) {
    const plum = new Color(0x8a4aa6);
    const night = new Color(0x4a2a72);
    torso(sculpt, ({ y }) => plum.clone().lerp(night, y < 0.55 ? 0.3 : 0), { from: 2 });
    skirtBell(sculpt, [[0.095, 0.275, 0.248], [0.125, 0.268, 0.24], [0.3, 0.222, 0.198], [0.52, 0.176, 0.148]], ({ v, u }) => (v < 0.2 ? new Color(0xe0a92e) : plum.clone().lerp(night, 0.12 + (Math.round(u * 12) % 2) * 0.3)));
    belt(sculpt, [0.5, 0.56], 0.024, 0xe0a92e);
    patch(sculpt, [FRONT - 0.045, FRONT + 0.045], [0.555, 0.805], 0.008, 2, 2, { color: 0xffffff, print: printed('moths') });
    for (const side of SIDES) {
      const bone = side > 0 ? 'foreArmL' : 'foreArmR';
      arm(sculpt, side, [0.06, 0.077, 0.07, 0.062], ({ v }) => plum.clone().lerp(night, v < 0.2 ? 0.2 : 0));
      sculpt.loft({ sides: 6, bone, color: ({ v }) => (v > 0.7 ? new Color(0xe0a92e) : plum.clone()), stations: [{ at: [0.288 * side, 0.64, 0.004], x: 0.058, z: 0.058 }, { at: [0.322 * side, 0.575, 0.01], x: 0.07, z: 0.07 }, { at: [0.35 * side, 0.515, 0.018], x: 0.086, z: 0.086 }, { at: [0.345 * side, 0.525, 0.017], x: 0.03, z: 0.03 }] });
      arm(sculpt, side, [0.037, 0.034, 0.02], skin, {}, 4);
    }
    const cape = (lift: number, outside: boolean) => (u: number, drop: number): Vector3 => {
      const share = outside ? u : 1 - u;
      const turn = (0.75 + (share - 0.5) * (0.38 + drop * 0.2)) * TAU;
      const wing = Math.abs(share - 0.5) * 2;
      const tip = Math.exp(-(((wing - 0.55) / 0.3) ** 2));
      const fallen = drop * (0.4 + tip * 0.34);
      const fold = Math.cos(share * Math.PI * 8) * 0.008 * drop;
      const x = 0.128 + fallen ** 0.7 * 0.24 + fold + lift + tip * drop * drop * 0.05;
      const z = 0.112 + fallen ** 0.7 * 0.21 + fold + lift;
      return new Vector3(Math.cos(turn) * x, 0.845 - fallen, Math.sin(turn) * z - 0.012);
    };
    const hang = (surface: Surface): Surface => (u, v) => surface(u, v < 1 / 3 ? 1 - v * 0.24 : 0.92 * (1 - (v - 1 / 3) * 1.5));
    const violet = new Color(0x6a3fa8);
    sculpt.grid({ columns: 8, rows: 3, bone: cloakSkin, color: ({ v, u }) => (v < 0.05 ? new Color(0x9ff5cf) : violet.clone().lerp(night, (Math.round(u * 8) % 2) * 0.3)), at: hang(cape(0.012, true)) });
    sculpt.grid({ columns: 8, rows: 3, bone: cloakSkin, color: 0x2fa98a, at: hang(cape(0, false)) });
    for (const side of SIDES) {
      sculpt.grid({
        columns: 6,
        rows: 2,
        bone: cloakSkin,
        glow: 0.25,
        shade: 0.4,
        color: ({ v }) => new Color(v < 0.3 ? 0x2a1450 : v < 0.8 ? TONES.paleGold : 0x9ff5cf),
        at: (u, v) => {
          const turn = -side * u * TAU;
          return cape(0.02, true)(0.5 + side * (0.27 + Math.cos(turn) * v * 0.085), 0.6 - Math.sin(turn) * v * 0.13);
        },
      });
    }
    const collar = (outside: boolean) => (u: number, v: number): Vector3 => {
      const share = outside ? u : 1 - u;
      const turn = Math.PI * 1.5 + (share - 0.5) * 3.5;
      const back = Math.max(0, -Math.sin(turn));
      const size = 0.1 + v * (0.07 + back * 0.02) + (outside ? 0.01 : 0);
      return new Vector3(Math.cos(turn) * size * 1.12, 0.835 + v * (0.05 + back * 0.03), Math.sin(turn) * size - 0.008);
    };
    sculpt.grid({ columns: 6, rows: 1, bone: 'chest', color: 0x6a3fa8, at: collar(true) });
    sculpt.grid({ columns: 6, rows: 1, bone: 'chest', color: 0x2fa98a, at: collar(false) });
    sculpt.blob([0, 0.832, 0.106], [0.03, 0.03, 0.016], 6, 2, { bone: 'chest', color: 0x9ff5cf, glow: 0.4 });
  },
};

const neoprene: BodyPiece = {
  belly: 0.18,
  spine: 0.16,
  mend: SEAT,
  build(sculpt) {
    const rubber = new Color(0x2f4157);
    const dark = new Color(0x1f2a37);
    const orange = 0xff8a1f;
    torso(sculpt, ({ x, y }) => rubber.clone().lerp(dark, Math.abs(x) > 0.12 && y < 0.72 ? 0.8 : 0), { from: 0, lift: 0.006 });
    sculpt.blob([0, 0.42, 0], [0.186, 0.1, 0.152], 10, 2, { color: 0x263446, bone: 'hips' });
    sculpt.loft({ sides: 8, bone: 'chest', color: 0x3f556e, stations: [{ at: [0, 0.85, 0], x: 0.115, z: 0.103 }, { at: [0, 0.876, 0.002], x: 0.098, z: 0.092 }] });
    for (const side of SIDES) {
      leg(sculpt, side, [[0.43, 0.09], [0.3, 0.09], [0.15, 0.076], [0.128, 0.082]], ({ y }) => (y < 0.14 ? new Color(orange) : rubber.clone().lerp(dark, y > 0.3 ? 0.1 : 0.45)));
      const shin = side > 0 ? 'shinL' : 'shinR';
      sculpt.blob([side * 0.105, 0.228, 0.072], [0.05, 0.056, 0.032], 6, 2, { color: orange, bone: shin });
      arm(sculpt, side, [0.062, 0.078, 0.073, 0.064, 0.052, 0.058, 0.03], ({ v }) => (v > 0.8 ? new Color(orange) : rubber.clone().lerp(dark, v > 0.55 ? 0.6 : 0)));
      const thigh = side > 0 ? 'thighL' : 'thighR';
      sculpt.loft({ sides: 6, bone: thigh, color: orange, stations: [{ at: [side * 0.1, 0.33, 0], x: 0.096, z: 0.1 }, { at: [side * 0.098, 0.345, 0], x: 0.104, z: 0.108 }, { at: [side * 0.094, 0.362, 0], x: 0.096, z: 0.1 }] });
      strap(sculpt, [FRONT + side * 0.045, 0.53], [FRONT + side * 0.1, 0.835], 0.042, 0.02, orange, 3);
    }
    belt(sculpt, [0.495, 0.55], 0.028, orange);
    belt(sculpt, [0.655, 0.695], 0.02, orange);
    patch(sculpt, [FRONT - 0.022, FRONT + 0.022], [0.555, 0.8], 0.014, 1, 3, { color: 0xc6d3de });
    sculpt.blob([0, 0.522, 0.172], [0.036, 0.03, 0.014], 5, 2, { color: 0xd4dde4, bone: 'hips' });
  },
};

const miller: BodyPiece = {
  belly: 0.2,
  spine: 0.225,
  mend: { turn: REAR, height: 0.38, x: 0.236, z: 0.2, slope: 0.4, bone: skirtSkin },
  build(sculpt, skin) {
    const linen = 0xfff6e6;
    const garnet = new Color(0xa8243a);
    const velvet = new Color(0x2a1a30);
    const petticoat = new Color(0xd8492f);
    torso(sculpt, linen, { from: 2 });
    skirtBell(sculpt, [[0.1, 0.325, 0.295], [0.15, 0.31, 0.28], [0.33, 0.25, 0.225], [0.48, 0.19, 0.158], [0.53, 0.176, 0.147]], ({ v, u }) => (v > 0.1 && v < 0.3 ? new Color(TONES.gold) : petticoat.clone().lerp(garnet, (Math.round(u * 14) % 2) * 0.55)), 14);
    sculpt.grid({
      columns: 7,
      rows: 3,
      bone: skirtSkin,
      color: ({ v, u }) => (v < 0.05 || u < 0.05 || u > 0.95 ? new Color(0x6a4a86) : velvet.clone()),
      at: (u, v) => {
        const turn = (0.03 + u * 0.44) * TAU;
        const drop = 1 - v;
        const wide = 0.186 + drop ** 1.15 * 0.13;
        return new Vector3(Math.cos(turn) * wide, 0.52 - drop * 0.34, Math.sin(turn) * wide * 0.9);
      },
    });
    belt(sculpt, [0.5, 0.55], 0.022, TONES.gold);
    const dengue = ({ v }: { v: number }): Color => (v < 0.05 ? velvet.clone() : garnet.clone());
    for (const middle of [FRONT, FRONT + 0.5]) patch(sculpt, [middle - 0.2, middle + 0.2], [0.6, 0.835], 0.014, 4, 3, { color: dengue });
    for (const side of SIDES) {
      strap(sculpt, [FRONT + side * 0.13, 0.565], [FRONT - side * 0.05, 0.79], 0.05, 0.024, 0x7d1a30, 2);
      arm(sculpt, side, [0.064, 0.08, 0.084, 0.076, 0.052], ({ y }) => new Color(linen).lerp(new Color(0xd9cfe6), y < 0.6 ? 0.35 : 0));
      arm(sculpt, side, [0.046, 0.034, 0.02], skin, {}, 4);
    }
    sculpt.blob([0, 0.775, 0.142], [0.024, 0.024, 0.014], 6, 2, { bone: 'chest', color: TONES.paleGold });
  },
};

const fishwife: BodyPiece = {
  belly: 0.195,
  spine: 0.15,
  mend: SEAT,
  build(sculpt, skin) {
    const navy = new Color(0x2b4a86);
    const yellow = new Color(0xf6c21c);
    const amber = new Color(0xd99a10);
    const rubber = ({ u, v }: { u: number; v: number }): Color => yellow.clone().lerp(amber, (v < 0.05 ? 0.7 : 0) + (Math.abs(u - 0.5) > 0.4 ? 0.35 : 0));
    torso(sculpt, 0xffffff, { from: 1, print: printed('stripes') });
    sculpt.blob([0, 0.42, 0], [0.18, 0.09, 0.148], 10, 2, { color: navy.getHex(), bone: 'hips' });
    sculpt.grid({
      columns: 9,
      rows: 3,
      bone: skirtSkin,
      color: rubber,
      shade: 0.4,
      glow: 0.12,
      at: (u, v) => {
        const turn = (u * 0.5 - 0.0) * TAU;
        const drop = 1 - v;
        return new Vector3(Math.cos(turn) * (0.192 + drop * 0.045), 0.54 - drop * 0.38, Math.sin(turn) * (0.158 + drop * 0.075));
      },
    });
    patch(sculpt, [FRONT - 0.13, FRONT + 0.13], [0.52, 0.76], 0.012, 4, 2, { color: ({ v }) => yellow.clone().lerp(amber, v > 0.95 ? 0.6 : 0) });
    belt(sculpt, [0.51, 0.545], 0.022, 0xd99a10);
    for (const side of SIDES) {
      leg(sculpt, side, [[0.43, 0.09], [0.28, 0.088], [0.15, 0.078]], navy.getHex());
      strap(sculpt, [FRONT + side * 0.1, 0.75], [FRONT + side * 0.105, 0.835], 0.036, 0.017, 0xd99a10, 2);
      arm(sculpt, side, [0.062, 0.078, 0.076, 0.068], 0xffffff, { print: printed('stripes', 1, 0.8) });
      arm(sculpt, side, [0.082, 0.07, 0.062, 0.03], ({ v }) => yellow.clone().lerp(amber, v < 0.1 || (v > 0.6 && v < 0.7) ? 0.7 : 0), {}, 3);
      arm(sculpt, side, [0.036, 0.02], skin, {}, 5);
    }
    sculpt.blob([-0.07, 0.32, 0.214], [0.03, 0.022, 0.008], 5, 2, { bone: 'skirt', color: 0xeaf4ff });
    sculpt.loft({ sides: 3, bone: 'skirt', front: [0, 0, 1], color: 0x5f8fd0, stations: [{ at: [-0.045, 0.32, 0.216], x: 0.004, z: 0.004 }, { at: [-0.018, 0.32, 0.216], x: 0.024, z: 0.004 }] });
  },
};

const piper: BodyPiece = {
  belly: 0.185,
  spine: 0.16,
  mend: SEAT,
  build(sculpt, skin) {
    const linen = 0xfff6e6;
    const wool = new Color(0x2f3a5c);
    const night = new Color(0x1f2540);
    torso(sculpt, linen, { from: 1 });
    sculpt.blob([0, 0.42, 0], [0.186, 0.096, 0.152], 10, 2, { color: night.getHex(), bone: 'hips' });
    sculpt.grid({
      columns: 9,
      rows: 3,
      bone: torsoSkin,
      color: ({ u, v }) => (u < 0.04 || u > 0.96 || v < 0.05 ? new Color(TONES.gold) : wool.clone().lerp(night, (Math.round(u * 9) % 2) * 0.4)),
      at: (u, v) => torsoAt(FRONT + 0.075 + u * 0.85, 0.53 + v * 0.295, 0.014),
    });
    belt(sculpt, [0.475, 0.555], 0.03, 0xc4262e);
    sculpt.grid({ columns: 1, rows: 2, bone: 'skirt', color: ({ v }) => new Color(v < 0.1 ? TONES.gold : 0xc4262e), at: (u, v) => new Vector3(-0.11 - u * 0.06, 0.29 + v * 0.22, 0.205 - v * 0.02) });
    for (const side of SIDES) {
      leg(sculpt, side, [[0.43, 0.092], [0.3, 0.098], [0.225, 0.088]], night.getHex());
      leg(sculpt, side, [[0.232, 0.092], [0.21, 0.096], [0.195, 0.08]], TONES.gold);
      leg(sculpt, side, [[0.21, 0.07], [0.13, 0.068]], 0xfff6e6);
      arm(sculpt, side, [0.064, 0.082, 0.088, 0.082, 0.05], linen);
      arm(sculpt, side, [0.056, 0.036, 0.02], ({ v }) => new Color(v < 0.3 ? TONES.gold : skin), {}, 4);
      sculpt.blob([side * 0.055, 0.72, 0.158], [0.014, 0.014, 0.01], 4, 2, { bone: 'chest', color: TONES.gold });
      sculpt.blob([side * 0.062, 0.65, 0.166], [0.014, 0.014, 0.01], 4, 2, { bone: 'chest', color: TONES.gold });
    }
  },
};

export const BODY_PIECES: Record<BodyId, BodyPiece> = { farmer, witch, neoprene, miller, fishwife, piper };
