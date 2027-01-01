import { Color } from 'three';
import { canopy } from '../canopy';
import { beadEye } from '../creatures/eyes';
import { SIDES } from '../limbs';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';

export const GUIA_MORPHS = ['blink'] as const;

const TOURISTS = [
  { at: [-0.5, 0.05], size: 0.92, coat: 0xf6cf3f, skin: 0xf3c19a },
  { at: [0, -0.07], size: 1.02, coat: 0x6fc3e8, skin: 0xc98a5c },
  { at: [0.5, 0.05], size: 0.84, coat: 0xf29ac0, skin: 0xf8d3b0 },
  { at: [-0.42, -0.53], size: 1, coat: 0x8fd49a, skin: 0xf8d3b0 },
  { at: [0.06, -0.65], size: 0.84, coat: TONES.cream, skin: 0xf3c19a },
  { at: [0.5, -0.53], size: 0.96, coat: 0xc4a5f0, skin: 0x9a6644 },
] as const;
const SCARLET = 0xe03a3a;
const LEADS = 0.55;
const LIFTED: Point = [0.3, 1.85, LEADS];

export const GUIA_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'guide', parent: 'root', at: [0, 0, LEADS] },
  { name: 'umbrella', parent: 'guide', at: [0.24, 0.72, LEADS] },
  ...TOURISTS.map(({ at: [x, z] }, index) => ({ name: `tourist${index}`, parent: 'root', at: [x, 0, z] as Point })),
];

const walker = (bone: string, coat: number, skin: number, detail?: Detail): Sculpt => {
  const shape = new Sculpt(detail);
  const cloth = new Color(coat);
  shape.loft({ sides: 8, bone, color: ({ u, v }) => cloth.clone().multiplyScalar(v < 0.1 ? 0.75 : Math.round(u * 8) % 2 ? 0.92 : 1), stations: [{ at: [0, 0.14, 0], x: 0.27, z: 0.22 }, { at: [0, 0.42, 0], x: 0.22, z: 0.18 }, { at: [0, 0.68, 0], x: 0.13, z: 0.12 }] });
  shape.blob([0, 0.86, 0], [0.22, 0.22, 0.2], 8, 5, { bone, color: coat });
  shape.blob([0, 0.85, 0.07], [0.165, 0.165, 0.16], 8, 4, { bone, color: skin, shade: 0.4 });
  for (const side of SIDES) {
    beadEye(shape, { bone, at: [side * 0.065, 0.89, 0.2], size: 0.045, lid: skin, turn: side * 0.2, tilt: 0.1 });
    shape.blob([side * 0.1, 0.05, 0.04], [0.07, 0.05, 0.11], 5, 2, { bone, color: 0x4a3a6a });
  }
  return shape;
};

export function sculptGuia(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  TOURISTS.forEach(({ at: [x, z], size, coat, skin }, index) => {
    const bone = `tourist${index}`;
    const tourist = walker(bone, coat, skin, detail);
    tourist.box([0, 0.5, 0.2], [0.15, 0.1, 0.08], { bone, color: TONES.outline });
    tourist.blob([0, 0.5, 0.25], [0.04, 0.04, 0.03], 6, 2, { bone, color: 0xa9dcf0, glow: 0.3 });
    sculpt.merge(tourist.scaled(size, [0, 0, 0], [x, 0, z]));
  });
  const guide = walker('guide', SCARLET, 0xf3c19a, detail);
  guide.blob([0, 0.775, 0.215], [0.06, 0.035, 0.02], 7, 2, { bone: 'guide', color: 0x8a2030, shade: 0.2 });
  sculpt.merge(guide.scaled(1.26, [0, 0, 0], [0, 0, LEADS]));
  const [x, top, z] = LIFTED;
  sculpt.loft({ sides: 5, bone: 'umbrella', color: SCARLET, stations: [{ at: [0.2, 0.74, LEADS], x: 0.08, z: 0.08 }, { at: [0.28, 1.02, LEADS], x: 0.055, z: 0.055 }] });
  sculpt.blob([0.285, 1.08, LEADS], [0.06, 0.06, 0.06], 5, 3, { bone: 'umbrella', color: 0xf3c19a });
  sculpt.loft({ sides: 4, bone: 'umbrella', color: 0x4a3a52, stations: [{ at: [0.28, 1, LEADS], x: 0.02, z: 0.02 }, { at: [x, top + 0.28, z], x: 0.02, z: 0.02 }] });
  canopy(sculpt, 'umbrella', [x, top - 0.1, z], 0.44, [SCARLET, TONES.white]);
  sculpt.blob([x, top - 0.08, z], [0.42, 0.04, 0.42], 8, 2, { bone: 'umbrella', color: 0xa02838 });
  return sculpt;
}
