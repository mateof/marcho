import { Color } from 'three';
import { lathe } from '../lathe';
import { belt, FRONT, patch, SIDES } from '../limbs';
import { MORPHS } from '../morphs';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { castroFolk } from './castroFolk';

const BEARD = 0xa8452a;
const GOLD = 0xf0c24a;
const HIDE = 0x7a4630;
const HOT = new Color(0xff5a2a);
const COALS = 0.46;
const AHEAD = 0.52;
const BELLOWS = [-0.64, 0.44] as const;

export const FERREIRO_MORPHS = [...MORPHS, 'flame'] as const;

const forge = (sculpt: Sculpt): void => {
  const at = [0, AHEAD] as const;
  lathe(sculpt, 'stand', ({ u, v }) => new Color(Math.round(u * 10 + v * 4) % 2 ? 0x6a6278 : 0x8f8794), [[0, 0.42, 0.34], [0.3, 0.38, 0.3], [COALS, 0.41, 0.33], [COALS, 0.32, 0.24]], { at });
  lathe(sculpt, 'stand', ({ u }) => new Color(Math.round(u * 10) % 2 ? 0xff7a2e : 0xa8243a), [[COALS - 0.03, 0.33, 0.25], [COALS + 0.03, 0]], { at, glow: 0.75, shade: 0 });
  sculpt.hidden('flame', [0, COALS, AHEAD], (piece) => {
    for (const [x, size, tall] of [[0, 0.24, 1.3], [-0.24, 0.13, 0.7], [0.24, 0.13, 0.78]]) lathe(piece, 'stand', ({ v }) => new Color(TONES.gold).lerp(HOT, v * 0.85), [[COALS, size * 0.5], [COALS + tall * 0.25, size], [COALS + tall * 0.6, size * 0.6], [COALS + tall, 0]], { at: [x, AHEAD], sides: 6, glow: 0.9, shade: 0 });
  });
  sculpt.moved('prop', ([x, y, z]) => [BELLOWS[0] + (x - BELLOWS[0]) * 1.35, 0.1 + (y - 0.1) * 1.75, z], (piece) => {
    lathe(piece, 'stand', ({ v }) => new Color(Math.round(v * 5) % 2 ? 0xc07a45 : HIDE), [[0.1, 0.2], [0.18, 0.15], [0.26, 0.2], [0.34, 0.15], [0.42, 0.2], [0.42, 0]], { at: BELLOWS, sides: 8 });
    piece.box([BELLOWS[0], 0.44, BELLOWS[1]], [0.34, 0.05, 0.42], { bone: 'stand', color: 0xc98a4a });
  });
};

export function sculptFerreiro(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  castroFolk(sculpt, { skin: 0xd99268, blush: 0xe0583f, nose: 0xe8734f, iris: 0x4a6f3a, brow: BEARD, tilt: 0.08, jaw: 1.14, shirt: 0x4f7a86, trousers: 0x5a4a62, shoes: 0xc98545 });
  lathe(sculpt, 'head', ({ u, v }) => new Color(BEARD).lerp(HOT, (Math.round(u * 12) % 2) * 0.3 + v * 0.1), [[0.66, 0], [0.74, 0.13, 0.08], [0.9, 0.27, 0.17], [1.03, 0.29, 0.17], [1.05, 0.2, 0.1]], { at: [0, 0.16], sides: 12 });
  for (const side of SIDES) sculpt.blob([side * 0.1, 1.045, 0.31], [0.11, 0.04, 0.04], 6, 3, { bone: 'head', color: 0xe07a3a });
  lathe(sculpt, 'head', GOLD, [[1.28, 0.296, 0.28], [1.325, 0.288, 0.27], [1.365, 0.245, 0.225]], { at: [0, -0.015], sides: 12 });
  patch(sculpt, [FRONT - 0.2, FRONT + 0.2], [0.42, 0.79], 0.034, 5, 3, { color: HIDE });
  belt(sculpt, [0.48, 0.53], 0.045, TONES.leather);
  forge(sculpt);
  sculpt.box([0.38, 0.54, 0.03], [0.045, 0.44, 0.045], { bone: 'held', color: TONES.wood });
  sculpt.box([0.38, 0.78, 0.03], [0.28, 0.15, 0.15], { bone: 'held', color: 0x6a6480 });
  return sculpt;
}
