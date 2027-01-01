import { dorna, rowingBoat } from '../../kit/landmarks/shore';
import { SEA_LEVEL } from '../../maze/coast';
import type { Troupe } from '../../roles';
import type { TownMapLook } from '../index';
import { styles } from './houses';
import { farewell } from './landmarks/farewell';
import { miniature } from './miniature';
import postcard from './postcard.webp';
import { TONES } from './tones';
import { zones } from './zones';

const HULLS = [TONES.red, TONES.blue, TONES.foam, TONES.ochre];

const ROW_OF_TRAPS: Troupe = {
  count: 4,
  spots: [[0, -0.96, 0], [0, -0.32, 0], [0, 0.32, 0], [0, 0.96, 0]],
};

const COATS = [
  [0xf4efe4, 0xfffaf0, 0xe9e6de, 0xf1e4cc, 0xe0b15a, 0x9fc4d4],
  [0xe0a23a, 0x3f86a8, 0xd9c08a, 0xe8e0cf, 0xc9583f, 0x5fa08c],
  [0x8b98a2, 0x7e8c98, 0x98a3a8, 0x8a9294, 0xa5adb0, 0x84939b, 0x929a9f],
  [0xa8875a, 0xd9584a, 0x4f8fb0, 0xf1e9d8, 0x5fa08c, 0xe0a84a],
];

export const corme: TownMapLook = {
  postcard,
  miniature,
  light: { sky: 0xf0f5fa, ground: 0x7480b8, skyStrength: 1.9, sun: 0xffeed6, sunStrength: 2.35 },
  sea: { deep: 0x275a72, shallow: 0x5f9fae, crest: 0xf2faf9 },
  plaza: { kind: 'rose', side: 5.4, color: 0x5a8fa6 },
  guises: {
    centola: { role: 'saba', active: 'drop' },
    navallas: { role: 'nasas', active: 'snap', troupe: ROW_OF_TRAPS },
  },
  town: { coats: COATS, roofs: zones.map(({ tones }) => tones.wall), styles },
  zones,
  farewell,
  buildBoat: (shape, x, z, index, side) => {
    const hull = HULLS[(index + side) % 4];
    if (index % 2) dorna(shape, x, SEA_LEVEL - 0.15, z, index + side, hull, true);
    else shape.placed([x, SEA_LEVEL - 0.08, z], index + side, (boat) => rowingBoat(boat, hull));
  },
};
