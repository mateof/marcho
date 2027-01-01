import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec, pointsOnFace } from '../face';
import { hairCap, lock } from '../hair';
import { belt, cloakSkin, dressedArm, FRONT, leg, patch, SIDES, torso } from '../limbs';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { foot } from '../wardrobe/shoes';

interface Tuno {
  skin: number;
  hair: number;
  streak: number;
  sash: number;
  hasBeard: boolean;
  hasCurls: boolean;
  body: readonly number[] | null;
}

const TUNOS = {
  tuna: { skin: 0xf0bd92, hair: 0x4a2f2a, streak: 0x6a4436, sash: 0xd8344a, hasBeard: true, hasCurls: false, body: [0, 0.12, 0.17, 0.15, 0.05, 0.026, 0.026, 0.045, 0] },
  pandeireta: { skin: 0xf8d3b0, hair: 0xb5622c, streak: 0xd98a42, sash: 0x2f9f86, hasBeard: false, hasCurls: false, body: null },
  guitarra: { skin: 0xb9784c, hair: 0x2f2638, streak: 0x4a3c58, sash: TONES.gold, hasBeard: true, hasCurls: true, body: [0, 0.12, 0.16, 0.095, 0.12, 0.026, 0.026, 0.05, 0] },
} satisfies Record<string, Tuno>;

export type TunoId = keyof typeof TUNOS;

const CLOTH = new Color(0x4d4282);
const FOLD = new Color(0x3a3168);
const RIBBONS = [0xff5a5a, TONES.gold, 0x5fd0b0, 0xff9ac8, 0x6fb8ff] as const;
const LINING = 0xb8304a;
const TIGHTS = 0x3a3168;

const cape = (sculpt: Sculpt): void => {
  const columns = 15;
  for (const outside of [true, false]) {
    sculpt.grid({
      columns,
      rows: 4,
      bone: cloakSkin,
      color: ({ u, v }) => {
        if (!outside) return new Color(LINING);
        const stripe = Math.round(u * columns);
        return stripe % 3 === 1 && v < 0.8 ? new Color(RIBBONS[Math.floor(stripe / 3) % RIBBONS.length]) : (stripe % 2 ? CLOTH : FOLD).clone();
      },
      at: (u, v) => {
        const turn = ((outside ? u : 1 - u) - 0.5) * 3.9;
        const reach = 0.11 + (1 - v) * 0.2 + (v < 0.9 ? 0.07 : 0) - (outside ? 0 : 0.012);
        return new Vector3(Math.sin(turn) * reach * 1.15, 0.85 - (1 - v) * 0.66, -Math.cos(turn) * reach - 0.02);
      },
    });
  }
};

const instrument = (sculpt: Sculpt, { body }: Tuno): void => {
  if (!body) {
    sculpt.loft({ sides: 8, bone: 'head', color: ({ v }) => new Color(v > 0.3 && v < 0.5 ? TONES.gold : 0x3a3168), stations: [{ at: [0, 1.32, 0], x: 0.5, z: 0.17 }, { at: [0, 1.42, 0], x: 0.48, z: 0.17 }, { at: [0, 1.56, 0], x: 0.3, z: 0.1 }, { at: [0, 1.62, 0], x: 0, z: 0 }] });
    sculpt.loft({ sides: 12, bone: 'chest', front: [0, 1, 0], color: ({ u, v }) => new Color(v > 0.7 ? TONES.cream : Math.round(u * 12) % 2 ? TONES.brass : 0xc8553d), stations: [{ at: [-0.02, 0.6, 0.24], x: 0.17, z: 0.17 }, { at: [-0.02, 0.61, 0.31], x: 0.19, z: 0.19 }, { at: [-0.02, 0.611, 0.315], x: 0.16, z: 0.16 }, { at: [-0.02, 0.61, 0.312], x: 0, z: 0 }] });
    return;
  }
  const along = [0, 0.04, 0.16, 0.3, 0.4, 0.44, 0.84, 0.9, 1];
  sculpt.loft({ sides: 8, bone: 'chest', front: [0, 0, 1], color: ({ v }) => new Color(v > 0.45 ? 0x6b3f2a : 0xe09a4a), stations: body.map((x, index) => ({ at: [-0.26 + along[index] * 0.74, 0.46 + along[index] * 0.27, 0.26] as const, x, z: index < 4 ? 0.06 : 0.02 })) });
  sculpt.blob([-0.11, 0.515, 0.318], [0.045, 0.045, 0.01], 7, 2, { bone: 'chest', color: TONES.leather });
};

export function sculptTuna(id: TunoId, detail?: Detail): Sculpt {
  const tuno: Tuno = TUNOS[id];
  const { skin, hair, streak, sash, hasBeard, hasCurls } = tuno;
  const sculpt = new Sculpt(detail);
  const face: FaceSpec = {
    skin,
    blush: 0xe8806a,
    jaw: 1,
    chin: 0.04,
    eye: { x: 0.33, y: 0.03, width: 0.21, height: 0.24, iris: 0x6a4a2a, lid: 0.8, lash: 0 },
    brow: { color: hair, y: 0.37, length: 0.42, thickness: 0.032, arch: 0.14, tilt: -0.08 },
    nose: { width: 0.045, height: 0.05, depth: 0.06, y: -0.13 },
    smile: { width: 0.25, curve: 0.13, skew: 0.02, y: -0.54, color: 0x8a2f3a },
  };
  new FaceSculptor(sculpt, face).head().nose(0xe0906a).mouths('even');
  hairCap(sculpt, { color: hair, streak, lift: 0.045, crown: 0.03, columns: 12, rows: 2, line: (around) => (Math.abs(around) > 1.1 ? -0.3 : 0.62) });
  if (hasCurls) for (const [x, y, z, size] of [[0, 1.42, -0.08, 0.3], [-0.3, 1.26, -0.08, 0.22], [0.3, 1.26, -0.08, 0.22], [0, 1.16, -0.28, 0.26]] as const) sculpt.blob([x, y, z], [size, size, size], 7, 4, { bone: 'head', color: streak });
  if (hasBeard) for (const side of SIDES) lock(sculpt, { points: pointsOnFace([[0.02, -0.29, 0.03], [0.2, -0.33, 0.045], [0.42, -0.2, 0.05]], face, side), sizes: [0.022, 0.03, 0], color: hair, front: [0, 0, 1] });
  torso(sculpt, 0x4d4282, { from: 1, lift: 0.01 });
  patch(sculpt, [FRONT - 0.12, FRONT + 0.12], [0.56, 0.8], 0.024, 4, 2, { color: ({ u, v }) => new Color(Math.abs(u - 0.5) > v * 0.42 ? sash : TONES.white) });
  sculpt.loft({ sides: 12, bone: 'chest', color: ({ u }) => new Color(Math.round(u * 12) % 2 ? TONES.white : 0xd9d2ea), stations: [{ at: [0, 0.82, 0], x: 0.1, z: 0.1 }, { at: [0, 0.845, 0], x: 0.17, z: 0.155 }, { at: [0, 0.87, 0], x: 0.1, z: 0.1 }] });
  belt(sculpt, [0.46, 0.5], 0.02, sash);
  cape(sculpt);
  sculpt.blob([0, 0.41, 0], [0.2, 0.1, 0.165], 10, 2, { bone: 'hips', color: 0x4d4282 });
  for (const side of SIDES) {
    dressedArm(sculpt, side, { sleeve: [0.07, 0.095, 0.085, 0.066, 0.056], cloth: ({ u, v }) => new Color(v < 0.5 && Math.round(u * 6) % 2 ? sash : 0x4d4282), wrist: [0.05, 0.036, 0.02], cuff: TONES.white, skin, pose: 'fist' });
    leg(sculpt, side, [[0.42, 0.1], [0.34, 0.125], [0.25, 0.115], [0.22, 0.07]], ({ u }) => new Color(Math.round(u * 6) % 2 ? sash : 0x4d4282));
    leg(sculpt, side, [[0.23, 0.066], [0.06, 0.054]], TIGHTS);
    foot(sculpt, side, [[-0.078, 0.042, 0, 0], [-0.065, 0.042, 0.05, 0.042], [0.07, 0.042, 0.066, 0.042], [0.16, 0.034, 0, 0]], 0x2f2450);
  }
  sculpt.hidden('prop', [-0.376, 0.44, 0.03], (bun) => bun.blob([-0.376, 0.4, 0.075], [0.075, 0.06, 0.07], 7, 3, { bone: 'foreArmR', color: 0xe0a050 }));
  instrument(sculpt, tuno);
  return sculpt;
}
