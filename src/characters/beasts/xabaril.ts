import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { SIDES } from '../limbs';
import { HEAD, type Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { beastBones, type Frame, LEGS } from './frame';
import { TONES } from '../tones';

const FUR = new Color(0x7a4f48);
const DARK = new Color(0x4a2c3c);
const TIPS = new Color(0xc98a5a);
const SNOUT = 0xf09a94;

const FRAME: Frame = {
  body: [0, 0.6, 0],
  neck: [0, 0.68, 0.34],
  jaw: [0, 0.6, 0.66],
  ears: [0, 1.0, 0.46],
  tail: [0, 0.74, -0.6],
  leg: { x: 0.19, y: 0.42, front: 0.3, back: -0.38 },
};
export const XABARIL_BONES = beastBones(FRAME);
const HEAD_AT: Point = [0, 0.78, 0.54];

const FACE: FaceSpec = {
  skin: FUR.getHex(),
  blush: 0x8f5c50,
  jaw: 1.05,
  chin: 0,
  ears: false,
  eye: { x: 0.36, y: 0.14, width: 0.2, height: 0.24, iris: 0x6a3f1f, lid: 0.8, lash: 0 },
  brow: { color: DARK.getHex(), y: 0.5, length: 0.36, thickness: 0.034, arch: 0.05, tilt: 0.05 },
  nose: { width: 0, height: 0, depth: 0, y: 0 },
  smile: { width: 0, curve: 0, skew: 0, y: 0, color: 0 },
};

const hide = ({ u, v, y }: { u: number; v: number; y: number }): Color => FUR.clone().lerp(DARK, y > 0.85 ? 0.75 : (Math.round(u * 12 + v * 7) % 2) * 0.35);

const mane = (sculpt: Sculpt): void => {
  for (let index = 0; index < 7; index++) {
    const z = 0.4 - index * 0.14;
    const y = 0.93 - Math.abs(index - 2.2) * 0.022;
    const tall = 0.2 - Math.abs(index - 2) * 0.02;
    for (const side of index % 2 ? [0] : [-0.07, 0.07]) sculpt.loft({ sides: 4, bone: 'body', color: ({ v }) => DARK.clone().lerp(TIPS, v), stations: [{ at: [side, y - 0.05, z], x: 0.06, z: 0.075 }, { at: [side * 1.5, y + tall * 0.6, z - 0.06], x: 0.04, z: 0.05 }, { at: [side * 1.8, y + tall, z - 0.15], x: 0, z: 0 }] });
  }
};

const muzzle = (sculpt: Sculpt): void => {
  const z = HEAD_AT[2];
  sculpt.loft({ sides: 10, bone: 'head', front: [0, 1, 0], color: ({ v }) => (v > 0.7 ? new Color(SNOUT) : FUR.clone().lerp(TIPS, v * 0.6)), stations: [{ at: [0, 0.74, z + 0.1], x: 0.17, z: 0.14 }, { at: [0, 0.715, z + 0.27], x: 0.125, z: 0.1 }, { at: [0, 0.71, z + 0.35], x: 0.112, z: 0.092 }, { at: [0, 0.71, z + 0.36], x: 0.125, z: 0.1 }, { at: [0, 0.71, z + 0.4], x: 0.12, z: 0.096 }, { at: [0, 0.71, z + 0.41], x: 0, z: 0 }] });
  for (const side of SIDES) {
    sculpt.blob([side * 0.045, 0.715, z + 0.408], [0.02, 0.03, 0.01], 6, 2, { bone: 'head', color: 0x7a2f4a });
    sculpt.loft({ sides: 5, bone: 'jaw', front: [0, 0, 1], color: 0xfff6e3, stations: [{ at: [side * 0.09, 0.62, z + 0.25], x: 0.024, z: 0.024 }, { at: [side * 0.15, 0.67, z + 0.28], x: 0.02, z: 0.02 }, { at: [side * 0.155, 0.745, z + 0.28], x: 0, z: 0 }] });
  }
  sculpt.blob([0, 0.62, z + 0.2], [0.1, 0.04, 0.15], 8, 4, { bone: 'jaw', color: ({ y }) => (y > 0.63 ? new Color(0x7a2040) : DARK.clone()) });
};

const ears = (sculpt: Sculpt): void => {
  const z = HEAD_AT[2];
  for (const side of SIDES) sculpt.loft({ sides: 6, bone: 'ears', front: [0, 0, 1], color: ({ u, v }) => (u > 0.1 && u < 0.4 && v < 0.8 ? new Color(SNOUT) : DARK.clone()), stations: [{ at: [side * 0.16, 0.97, z - 0.05], x: 0.065, z: 0.035 }, { at: [side * 0.235, 1.07, z - 0.04], x: 0.075, z: 0.03 }, { at: [side * 0.29, 1.15, z - 0.02], x: 0, z: 0 }] });
};

const sunglasses = (sculpt: Sculpt): void => {
  const piece = new Sculpt(sculpt.detail);
  for (const side of SIDES) {
    const lens = (grow: number, lift: number) => (u: number, v: number): Vector3 => {
      const turn = u * Math.PI * 2;
      const corner = Math.sin(turn) > 0 ? 1 : 1.25;
      return onHead(side * 0.4 + Math.cos(turn) * (0.29 + grow) * v, 0.12 + Math.sin(turn) * (0.25 + grow) * v * corner, lift, FACE);
    };
    piece.grid({ columns: 10, rows: 1, bone: 'head', color: 0xff5a8a, shade: 0.2, at: lens(0.05, 0.05) });
    piece.grid({ columns: 10, rows: 1, bone: 'head', shade: 0, color: ({ y }) => new Color(0x140e2a).lerp(new Color(0x5a4ad0), Math.max(0, Math.min(1, (y - HEAD.y - 0.03) * 9))), at: lens(0, 0.056) });
    const temple = (u: number, v: number): Vector3 => onHead(side * (0.7 + (side > 0 ? u : 1 - u) * 0.8), 0.12 + v * 0.09, 0.05, FACE);
    piece.grid({ columns: 3, rows: 1, bone: 'head', color: 0xff5a8a, at: temple });
  }
  piece.grid({ columns: 2, rows: 1, bone: 'head', color: 0xff5a8a, at: (u, v) => onHead(-0.12 + u * 0.24, 0.14 + v * 0.1, 0.056, FACE) });
  const fitted = piece.scaled(0.86, [HEAD.x, HEAD.y, HEAD.z], HEAD_AT);
  sculpt.moved('glasses', ([x, y, z]) => {
    const [up, ahead] = [y - HEAD_AT[1], z - HEAD_AT[2]];
    const tilt = -0.72;
    return [x, HEAD_AT[1] + up * Math.cos(tilt) - ahead * Math.sin(tilt) + 0.02, HEAD_AT[2] + up * Math.sin(tilt) + ahead * Math.cos(tilt)];
  }, (moving) => moving.merge(fitted));
};

const legs = (sculpt: Sculpt): void => {
  const { x, front, back } = FRAME.leg;
  LEGS.forEach((bone, index) => {
    const [out, deep] = [index % 2 ? -x : x, index < 2 ? front : back];
    sculpt.loft({ sides: 6, bone, color: ({ v }) => DARK.clone().lerp(FUR, v), stations: [{ at: [out, 0.05, deep], x: 0.06, z: 0.06 }, { at: [out, 0.2, deep], x: 0.064, z: 0.064 }, { at: [out, 0.36, deep], x: 0.1, z: 0.12 }, { at: [out * 0.8, 0.54, deep], x: 0.09, z: 0.11 }] });
    sculpt.loft({ sides: 8, bone, front: [0, 1, 0], color: ({ y }) => new Color(y < 0.015 ? 0x2f8fb8 : 0x5fe3c0), stations: [{ at: [out, 0.02, deep - 0.09], x: 0, z: 0 }, { at: [out, 0.02, deep - 0.085], x: 0.07, z: 0.02 }, { at: [out, 0.02, deep + 0.14], x: 0.09, z: 0.02 }, { at: [out, 0.02, deep + 0.17], x: 0, z: 0 }] });
    sculpt.loft({ sides: 4, bone, front: [0, 0, 1], color: 0xff5a8a, stations: [{ at: [out - 0.075, 0.03, deep + 0.05], x: 0.014, z: 0.03 }, { at: [out, 0.085, deep + 0.06], x: 0.014, z: 0.03 }, { at: [out + 0.075, 0.03, deep + 0.05], x: 0.014, z: 0.03 }] });
  });
};

const float = (sculpt: Sculpt): void => {
  const [columns, rows] = [16, 6];
  const ring = (dropped: boolean) => (u: number, v: number): Vector3 => {
    const [around, tube] = [u * Math.PI * 2, -v * Math.PI * 2];
    const reach = 0.36 + Math.cos(tube) * 0.095;
    const across = Math.cos(around) * reach;
    const along = Math.sin(around) * reach;
    return dropped ? new Vector3(across, 0.1 + Math.sin(tube) * 0.095, -0.08 - along) : new Vector3(across, 0.61 + along, -0.08 + Math.sin(tube) * 0.095);
  };
  sculpt.grid({ columns, rows, bone: 'body', glow: 0.1, color: ({ u }) => new Color(Math.floor(u * 8 + 0.01) % 2 ? TONES.white : 0xff5a4a), at: ring(false), morphs: { gone: ring(true) } });
};

export function sculptXabaril(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  sculpt.vanishing('gone', [0, 0.12, -0.08], (boar) => {
    boar.loft({ sides: 12, bone: 'body', front: [0, 1, 0], color: hide, stations: [{ at: [0, 0.62, -0.64], x: 0, z: 0 }, { at: [0, 0.62, -0.6], x: 0.17, z: 0.19 }, { at: [0, 0.61, -0.4], x: 0.27, z: 0.28 }, { at: [0, 0.61, -0.08], x: 0.29, z: 0.295 }, { at: [0, 0.66, 0.22], x: 0.285, z: 0.31 }, { at: [0, 0.7, 0.44], x: 0.2, z: 0.23 }, { at: [0, 0.7, 0.48], x: 0, z: 0 }] });
    const face = new Sculpt(detail);
    new FaceSculptor(face, FACE).head();
    boar.merge(face.scaled(0.86, [HEAD.x, HEAD.y, HEAD.z], HEAD_AT));
    muzzle(boar);
    ears(boar);
    mane(boar);
    legs(boar);
    sunglasses(boar);
    boar.loft({ sides: 5, bone: 'tail', front: [1, 0, 0], color: ({ v }) => FUR.clone().lerp(DARK, v), stations: [{ at: [0, 0.74, -0.58], x: 0.03, z: 0.03 }, { at: [0.02, 0.84, -0.68], x: 0.024, z: 0.024 }, { at: [0.06, 0.9, -0.62], x: 0.024, z: 0.024 }, { at: [0.03, 0.98, -0.66], x: 0.045, z: 0.045 }, { at: [0.03, 1.05, -0.7], x: 0, z: 0 }] });
  });
  float(sculpt);
  return sculpt;
}
