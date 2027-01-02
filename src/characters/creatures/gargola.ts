import { Color } from 'three';
import { SIDES } from '../limbs';
import { TAU } from '../math';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt, type Spot } from '../Sculpt';
import { TONES } from '../tones';
import { beadEye } from './eyes';

export const GARGOLA_MORPHS = ['blink', 'jet'] as const;

const HIPS = 0.3;
const MOUTH: Point = [0, 0.97, 0.38];
const SHALLOWS = new Color(0x8fd0ee);
const FOAM = new Color(0xeafaff);
const STONE = new Color(0xa9a6b4);
const MOSS = new Color(0x8fae6a);

export const GARGOLA_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'head', parent: 'root', at: [0, 0.86, 0.06] },
  { name: 'jaw', parent: 'head', at: [0, 0.93, 0.12] },
  { name: 'wings', parent: 'root', at: [0, 0.72, -0.16] },
];

const mossy = ({ u, v, y }: Spot): Color => STONE.clone().lerp(MOSS, (Math.round(u * 9 + v * 7) % 4 === 0 ? 0.45 : 0) + (y < 0.3 ? 0.25 : 0));

const jet = (sculpt: Sculpt): void => {
  const arc: readonly Point[] = [MOUTH, [0, 1.06, 0.56], [0, 0.9, 0.78], [0, 0.5, 0.9], [0, 0.04, 0.94]];
  sculpt.hidden('jet', MOUTH, (water) => {
    water.loft({ sides: 7, bone: 'root', glow: 0.35, shade: 0, color: ({ v }) => SHALLOWS.clone().lerp(FOAM, v), stations: arc.map((at, index) => ({ at, x: 0.09 + index * 0.02, z: 0.08 + index * 0.012 })) });
    for (let drop = 0; drop < 7; drop++) {
      const turn = (drop / 7) * TAU;
      water.blob([Math.sin(turn) * 0.3, 0.1 + (drop % 3) * 0.07, 0.9 + Math.cos(turn) * 0.12], [0.07, 0.09, 0.07], 4, 3, { bone: 'root', color: FOAM.getHex(), glow: 0.35, shade: 0 });
    }
  });
  sculpt.hidden('jet', [0, 0.02, 0], (pool) =>
    pool.loft({ sides: 16, bone: 'root', glow: 0.25, shade: 0, color: ({ v }) => FOAM.clone().lerp(SHALLOWS, v), stations: [{ at: [0, 0.02, 0.1], x: 1.02, z: 0.62 }, { at: [0, 0.03, 0.1], x: 0.86, z: 0.5 }, { at: [0, 0.03, 0.1], x: 0, z: 0 }] }),
  );
};

export function sculptGargola(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  sculpt.box([0, 0.11, 0], [0.86, 0.22, 0.76], { bone: 'root', color: 0x8f8b9c });
  sculpt.box([0, 0.26, 0], [0.72, 0.08, 0.62], { bone: 'root', color: 0xc9c5d2 });
  sculpt.loft({ sides: 9, bone: 'root', color: mossy, stations: [{ at: [0, HIPS, -0.06], x: 0.27, z: 0.24 }, { at: [0, 0.45, -0.06], x: 0.28, z: 0.25 }, { at: [0, 0.68, -0.01], x: 0.2, z: 0.18 }, { at: [0, 0.88, 0.05], x: 0.14, z: 0.14 }] });
  sculpt.blob([0, 1.03, 0.1], [0.26, 0.22, 0.24], 10, 6, { bone: 'head', color: mossy });
  sculpt.blob([0, 1, 0.3], [0.17, 0.08, 0.15], 8, 4, { bone: 'head', color: STONE.getHex() });
  sculpt.loft({ sides: 8, bone: 'jaw', front: [0, 1, 0], color: ({ y }) => new Color(y > 0.925 ? 0x7a3a5a : 0xa9a6b4), stations: [{ at: [0, 0.9, 0.12], x: 0.16, z: 0.05 }, { at: [0, 0.9, 0.34], x: 0.15, z: 0.045 }, { at: [0, 0.9, 0.42], x: 0, z: 0 }] });
  for (const side of SIDES) {
    beadEye(sculpt, { bone: 'head', at: [side * 0.115, 1.14, 0.26], size: 0.085, lid: 0x8f8b9c, iris: TONES.gold, turn: side * 0.15, tilt: 0.3, rest: 0.55 });
    sculpt.loft({ sides: 5, bone: 'head', color: 0xd9d4e0, stations: [{ at: [side * 0.14, 1.18, 0.04], x: 0.06, z: 0.06 }, { at: [side * 0.25, 1.32, 0], x: 0.04, z: 0.04 }, { at: [side * 0.22, 1.45, 0.03], x: 0, z: 0 }] });
    sculpt.loft({ sides: 4, bone: 'head', front: [0, 0, 1], color: STONE.getHex(), stations: [{ at: [side * 0.22, 1.06, 0.08], x: 0.06, z: 0.03 }, { at: [side * 0.42, 1.14, 0.02], x: 0, z: 0 }] });
    sculpt.loft({ sides: 6, bone: 'root', color: mossy, stations: [{ at: [side * 0.15, 0.68, 0.1], x: 0.075, z: 0.075 }, { at: [side * 0.19, 0.48, 0.2], x: 0.06, z: 0.06 }, { at: [side * 0.18, HIPS, 0.24], x: 0.07, z: 0.08 }] });
    sculpt.blob([side * 0.27, 0.42, 0.02], [0.12, 0.14, 0.2], 7, 4, { bone: 'root', color: mossy });
    for (const [tip, low] of [[0.72, 0.06], [0.64, -0.14], [0.48, -0.26]] as const) sculpt.loft({ sides: 4, bone: 'wings', front: [0, 0, 1], color: 0xbcb8c8, stations: [{ at: [side * 0.1, 0.7, -0.18], x: 0.1, z: 0.03 }, { at: [side * tip * 0.7, 0.88 + low * 0.6, -0.24], x: 0.09, z: 0.022 }, { at: [side * tip, 0.94 + low, -0.26], x: 0, z: 0 }] });
  }
  jet(sculpt);
  return sculpt;
}
