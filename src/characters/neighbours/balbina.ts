import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec } from '../face';
import { hairCap } from '../hair';
import { belt, dressedArm, FRONT, leg, patch, SIDES, skirtSkin, torso } from '../limbs';
import { type Detail, loftSurface, Sculpt, type Station, type Surface } from '../Sculpt';
import { TONES } from '../tones';
import { ankle, foot } from '../wardrobe/shoes';

const HAIR = 0xb8703a;
const STREAK = 0xe0a05a;
const BLUE = new Color(0x2f5fa8);
const DEEP = new Color(0x1f3f7c);

const FACE: FaceSpec = {
  skin: 0xfac8a8,
  blush: 0xf0707a,
  jaw: 1.0,
  chin: 0.03,
  ears: false,
  eye: { x: 0.35, y: 0.03, width: 0.235, height: 0.28, iris: 0x4f8fd0, lid: 0.72, lash: 1.5 },
  brow: { color: 0x8a4a28, y: 0.43, length: 0.38, thickness: 0.022, arch: 0.11, tilt: 0 },
  nose: { width: 0.032, height: 0.03, depth: 0.038, y: -0.18 },
  smile: { width: 0.28, curve: 0.11, skew: 0.01, y: -0.45, color: 0xc4304a },
};

const skirt = (sculpt: Sculpt): void => {
  const hanging: Station[] = [{ at: [0, 0.14, 0], x: 0.31, z: 0.28 }, { at: [0, 0.2, 0], x: 0.295, z: 0.265 }, { at: [0, 0.36, 0], x: 0.24, z: 0.212 }, { at: [0, 0.53, 0], x: 0.18, z: 0.15 }];
  const open: Station[] = [{ at: [0, 0.31, 0], x: 0.68, z: 0.68 }, { at: [0, 0.355, 0], x: 0.6, z: 0.6 }, { at: [0, 0.455, 0], x: 0.38, z: 0.37 }, { at: [0, 0.53, 0], x: 0.18, z: 0.15 }];
  const layer = (drop: number, inside: boolean): { at: Surface; morphs: Record<string, Surface> } => {
    const lowered = (stations: readonly Station[]): Surface => {
      const surface = loftSurface(stations.map((station) => ({ ...station, at: [0, station.at[1] - drop, 0] as const, x: station.x - drop * 0.6, z: station.z - drop * 0.6 })), [0, 0, 1], 0, sculpt.curved);
      return (u, v) => surface(inside ? 1 - u : u, v);
    };
    return { at: lowered(hanging), morphs: { prop: lowered(open) } };
  };
  const columns = 16;
  sculpt.grid({ columns, rows: 3, bone: skirtSkin, color: ({ u, v }) => (v < 0.05 ? new Color(TONES.paleGold) : BLUE.clone().lerp(DEEP, (Math.round(u * columns) % 2) * 0.55)), ...layer(0, false) });
  sculpt.grid({ columns, rows: 3, bone: skirtSkin, shade: 0.4, color: ({ v }) => new Color(v < 0.05 ? 0xffb8c4 : 0xfff6e6), ...layer(0.02, true) });
};

const braid = (sculpt: Sculpt): void => {
  const beads = 9;
  sculpt.loft({
    sides: 6,
    bone: 'back',
    color: ({ v }) => new Color(v > 0.8 && v < 0.93 ? TONES.gold : Math.round(v * beads) % 2 ? HAIR : STREAK),
    stations: Array.from({ length: beads + 1 }, (_, index) => {
      const share = index / beads;
      const size = index === beads ? 0 : (index % 2 ? 0.066 : 0.046) * (1 - share * 0.3);
      return { at: [0, 0.98 - share * 0.68, -0.3 - share * 0.08] as const, x: size, z: size };
    }),
  });
};

const castanets = (sculpt: Sculpt, side: number): void => {
  const bone = side > 0 ? 'foreArmL' : 'foreArmR';
  for (const [out, tone] of [[0.352, 0x6a3420], [0.4, 0x8a4a2a]]) sculpt.blob([side * out, 0.385, 0.075], [0.022, 0.052, 0.046], 7, 4, { bone, color: tone });
  sculpt.blob([side * 0.376, 0.435, 0.075], [0.03, 0.014, 0.014], 5, 2, { bone, color: 0xff5a4a });
};

export function sculptBalbina(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  new FaceSculptor(sculpt, FACE).head().nose().mouths('even');
  hairCap(sculpt, { color: HAIR, streak: STREAK, lift: 0.024, crown: 0.02, columns: 16, rows: 3, line: (around) => Math.max(-0.5, 0.8 - Math.abs(around) * 0.28 - Math.max(0, Math.abs(around) - 0.85) * 1.7) });
  for (const side of SIDES) sculpt.blob([side * 0.325, 1.01, 0.06], [0.02, 0.034, 0.02], 5, 3, { bone: 'head', color: TONES.paleGold, glow: 0.2 });
  sculpt.blob([0.19, 1.07, 0.268], [0.04, 0.02, 0.008], 6, 1, { bone: 'head', color: TONES.white });
  braid(sculpt);
  torso(sculpt, TONES.white, { from: 2 });
  for (const middle of [FRONT, FRONT + 0.5]) patch(sculpt, [middle - 0.17, middle + 0.17], [0.53, 0.785], 0.016, 4, 3, { color: BLUE.getHex() });
  belt(sculpt, [0.505, 0.55], 0.022, TONES.paleGold);
  skirt(sculpt);
  sculpt.grid({
    columns: 4,
    rows: 2,
    bone: skirtSkin,
    color: ({ v, u }) => new Color(v < 0.05 || u < 0.05 || u > 0.95 ? 0xffb8c4 : TONES.white),
    at: (u, v) => new Vector3((0.5 - u) * -0.3, 0.52 - (1 - v) * 0.26, 0.168 + (1 - v) * 0.088 - (u - 0.5) ** 2 * 0.16),
    morphs: { prop: (u, v) => new Vector3((0.5 - u) * -0.4, 0.535 - (1 - v) * 0.13, 0.17 + (1 - v) * 0.3 - (u - 0.5) ** 2 * 0.16) },
  });
  for (const side of SIDES) {
    leg(sculpt, side, [[0.44, 0.07], [0.26, 0.066], [0.15, 0.056]], 0xfff6e6);
    ankle(sculpt, side, [[0.05, 0.052], [0.17, 0.057]], () => new Color(0xfff6e6));
    foot(sculpt, side, [[-0.078, 0.042, 0, 0], [-0.065, 0.042, 0.05, 0.042], [0.07, 0.04, 0.064, 0.04], [0.145, 0.036, 0.046, 0.032], [0.16, 0.034, 0, 0]], ({ y }) => new Color(y < 0.02 ? TONES.brass : 0xc4263c));
    dressedArm(sculpt, side, { sleeve: [0.066, 0.092, 0.092, 0.06], cloth: TONES.white, wrist: [0.044, 0.038, 0.034, 0.02], skin: FACE.skin, pose: 'fist' });
    castanets(sculpt, side);
  }
  return sculpt;
}
