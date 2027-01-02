import { Color } from 'three';
import { disc, lathe } from '../lathe';
import { belt, skirtSkin } from '../limbs';
import { type Detail, type Paint, Sculpt } from '../Sculpt';
import { castroFolk } from './castroFolk';

const STONE = 0xa9a4b4;
const CRACK = 0x77708a;
const PALE = 0xd9d3d6;
const MOSS = [
  ['head', 0.14, 1.45, 0.07, 0.11],
  ['head', -0.17, 1.4, -0.08, 0.13],
  ['chest', 0.2, 0.83, -0.01, 0.1],
  ['chest', -0.2, 0.83, -0.01, 0.1],
] as const;

const carved = (base: number, sides: number): Paint => ({ u, v }) => new Color(base).lerp(new Color(CRACK), Math.round(u * sides + v * 3) % 3 === 0 ? 0.5 : 0);

export function sculptGuerreiro(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  castroFolk(sculpt, { skin: STONE, blush: 0x968ea2, nose: STONE, iris: 0xe08a2e, brow: CRACK, tilt: 0.1, jaw: 1.16, shirt: carved(STONE, 10), trousers: carved(STONE, 6), shoes: PALE });
  lathe(sculpt, 'head', carved(PALE, 12), [[1.22, 0.325, 0.31], [1.28, 0.345, 0.33], [1.3, 0.31, 0.295], [1.42, 0.265, 0.25], [1.5, 0.16, 0.15], [1.53, 0.05], [1.59, 0]], { at: [0, -0.025], sides: 12 });
  lathe(sculpt, 'chest', 0xe3bd5f, [[0.79, 0.15, 0.13], [0.815, 0.185, 0.165], [0.84, 0.14, 0.125]]);
  lathe(sculpt, skirtSkin, carved(STONE, 12), [[0.25, 0.25, 0.22], [0.4, 0.215, 0.185], [0.5, 0.2, 0.17]], { sides: 12 });
  belt(sculpt, [0.48, 0.54], 0.045, PALE);
  disc(sculpt, 'held', carved(PALE, 12), [0.39, 0.5, 0.16], 0.37, 0.035);
  sculpt.blob([0.39, 0.5, 0.2], [0.1, 0.1, 0.06], 8, 4, { bone: 'held', color: CRACK });
  for (const [bone, x, y, z, size] of MOSS) sculpt.blob([x, y, z], [size, size * 0.5, size], 6, 3, { bone, color: 0x8fae45 });
  sculpt.hidden('prop', [-0.376, 0.44, 0.03], (nut) => nut.blob([-0.376, 0.42, 0.1], [0.08, 0.075, 0.06], 7, 4, { bone: 'foreArmR', color: 0xa8582c }));
  return sculpt;
}
