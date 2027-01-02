import { fleet } from '../../kit/fleet';
import { waveTroupe } from '../../kit/troupes';
import type { TownMapLook } from '../index';
import { styles } from './houses';
import { farewell } from './landmarks/farewell';
import { miniature } from './miniature';
import postcard from './postcard.webp';
import { zones } from './zones';

const HULLS = [0x2f6f9a, 0xe0463f, 0xfff6e3, 0xf0b53a];

const COATS = [
  [0xffffff, 0xf3eee2, 0xe6eef0, 0xfff6e3, 0xeef4ea, 0xf7ece6],
  [0xbfae94, 0xd8caae, 0xad9c82, 0xcbb794, 0xe2d6bf, 0xb9a99a],
  [0xa5a898, 0xb7b6a4, 0x94988a, 0xc4bfac, 0x9da08c],
  [0x9aa3b2, 0xaeb5c0, 0x8a93a4, 0xbcc2ca, 0xa3a8b6],
];

export const coruna: TownMapLook = {
  postcard,
  miniature,
  light: { sky: 0xf2f6ff, ground: 0x7077c8, skyStrength: 1.75, sun: 0xfff4dc, sunStrength: 2.7 },
  sea: { deep: 0x1f5f92, shallow: 0x58b4c4, crest: 0xeaf7f6 },
  plaza: { kind: 'rose', side: 5.4, color: 0x4f86b8 },
  guises: {
    percebes: { role: 'vento', active: 'blow', faces: 'corridor', troupe: waveTroupe(), roller: 'refacho' },
    polbo: { role: 'farol', idle: 'idle', grip: 'beam' },
  },
  town: { coats: COATS, roofs: zones.map(({ tones }) => tones.wall), styles },
  zones,
  farewell,
  buildBoat: fleet(HULLS),
};
