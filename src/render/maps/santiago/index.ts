import { MATERIALS } from '../../kit/materials';
import type { TownMapLook } from '../index';
import { styles } from './houses';
import { farewell } from './landmarks/farewell';
import { miniature } from './miniature';
import postcard from './postcard.webp';
import { TONES } from './tones';
import { zones } from './zones';

const COATS = [
  [TONES.granite, 0xefe9e4, 0xb4aeb4, 0xd8d2d4, 0x8e8a92, 0xe6dccb],
  [TONES.sandstone, 0xc2ae86, 0xd6c49e, 0xb7a27a, 0xe0d0ac, 0xbfa678],
  [0xb9b0a4, 0xc9c0b2, 0xa69d94, 0xd4ccc0, 0xb3a392, 0xc2bdb8],
  [0x8f8b92, 0xa09a9c, 0x827e88, 0xb0a8a4, 0x959098, 0xa6a098],
];

export const santiago: TownMapLook = {
  postcard,
  miniature,
  light: { sky: 0xd6d4f6, ground: 0x7068a8, skyStrength: 1.9, sun: 0xffc59a, sunStrength: 2.4 },
  land: { fields: [0x8fa865, 0xa3b76c, 0x7d9a5b, 0xb5b676, 0x88a567], hill: 0x7c9f5f, oak: 0x5b8650, trunk: MATERIALS.darkWood, mist: 0xc6e0ee },
  rain: 260,
  plaza: { kind: 'rose', side: 5.4, color: TONES.gold },
  guises: {
    pementos: { role: 'gargola' },
    navallas: { role: 'paraugas' },
    peliqueiro: { role: 'guia' },
    cans: { role: 'tuna', shout: 'anotherDay' },
  },
  town: { coats: COATS, roofs: zones.map(({ tones }) => tones.wall), styles },
  zones,
  farewell,
};
