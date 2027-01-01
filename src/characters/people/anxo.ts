import { Color } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { hairCap } from '../hair';
import { TONES } from '../tones';
import { pipes } from '../wardrobe/extras';
import type { Person } from './person';

const HAIR = 0x2a2030;
const STREAK = 0x4a3a52;

const FACE: FaceSpec = {
  skin: 0xc98458,
  blush: 0xc4503f,
  jaw: 0.97,
  chin: 0.05,
  eye: { x: 0.34, y: 0.04, width: 0.23, height: 0.27, iris: 0x4a7a3a, lid: 0.85, lash: 0 },
  brow: { color: HAIR, y: 0.42, length: 0.4, thickness: 0.029, arch: 0.05, tilt: 0.06 },
  nose: { width: 0.036, height: 0.044, depth: 0.056, y: -0.15 },
  smile: { width: 0.25, curve: 0.075, skew: 0.05, y: -0.46, color: 0x7a2a34 },
};

export const anxo: Person = {
  name: 'Anxo',
  trade: 'gaiteiro',
  skin: FACE.skin,
  hair: { color: HAIR, streak: STREAK },
  outfit: { head: 'monteira', body: 'piper', extra: 'bagpipe', shoes: 'gaiters', thread: 'wool' },
  head(sculpt) {
    new FaceSculptor(sculpt, FACE).head().nose(0xd67a58).mouths('gap');
    hairCap(sculpt, { color: HAIR, streak: STREAK, lift: 0.02, crown: 0.02, columns: 14, rows: 2, flare: (around) => Math.max(0, Math.abs(around) - 1.2) * 0.03, line: (around) => (Math.abs(around) > 1.2 ? -0.4 : 0.72) });
    for (const [across, up, size] of [[-0.42, 0.55, 0.052], [-0.2, 0.61, 0.056], [0.04, 0.58, 0.06], [0.28, 0.61, 0.055], [0.48, 0.52, 0.05]]) {
      const { x, y, z } = onHead(across, up, 0.012);
      sculpt.blob([x, y, z], [size, size * 0.8, size * 0.7], 5, 2, { bone: 'head', color: across > 0 ? HAIR : STREAK });
    }
    const chin = onHead(0, -0.86, 0.006, FACE);
    sculpt.blob([chin.x, chin.y, chin.z], [0.045, 0.034, 0.024], 5, 2, { bone: 'head', color: HAIR });
  },
  prop(sculpt) {
    sculpt.hidden('prop', [0.12, 0.62, 0.05], (piece) => {
      piece.blob([0.13, 0.64, 0.235], [0.16, 0.115, 0.09], 8, 4, { bone: 'chest', color: ({ u, v }) => new Color(0x2f8a55).lerp(new Color(0x1d5a3a), (Math.round(u * 8 + v * 4) % 2) * 0.6) });
      pipes(piece, 'chest', [0.24, 0.7, 0.2], [[0.62, 0.98, 0.1]]);
      piece.loft({ sides: 5, bone: 'chest', color: TONES.leather, front: [1, 0, 0], stations: [{ at: [0.05, 0.71, 0.29], x: 0.014, z: 0.014 }, { at: [0.015, 0.93, 0.35], x: 0.012, z: 0.012 }] });
      piece.loft({ sides: 5, bone: 'chest', color: ({ v }) => new Color(v > 0.8 ? 0xffd98a : TONES.leather), front: [0, 0, 1], stations: [{ at: [0.02, 0.63, 0.31], x: 0.015, z: 0.015 }, { at: [-0.05, 0.44, 0.36], x: 0.018, z: 0.018 }, { at: [-0.06, 0.41, 0.367], x: 0.03, z: 0.03 }] });
    });
  },
};
