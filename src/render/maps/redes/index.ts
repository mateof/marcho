import { rowingBoat } from '../../kit/landmarks/shore';
import { SEA_LEVEL } from '../../maze/coast';
import type { Troupe } from '../../roles';
import type { TownMapLook } from '../index';
import { houses } from './houses';
import { farewell } from './landmarks/farewell';
import { miniature } from './miniature';
import postcard from './postcard.webp';
import { zones } from './zones';

const HULLS = [0xe0463f, 0x3f7fd0, 0xf0b53a, 0x5fc2b0, 0xfff6e3];

const SPILLS: Troupe = {
  count: 10,
  spots: [[-4.1, -0.3, 0.2], [-3.3, 0.55, 2.4], [-2.3, -0.45, 3.6], [-1.4, 0.4, 0.9], [-0.4, -0.5, 5.2], [0.5, 0.45, 2.9], [1.5, -0.35, 1.3], [2.4, 0.5, 4.4], [3.3, -0.45, 0.4], [4.1, 0.35, 3.3]],
};

const COATS = [
  [0xe8604c, 0xf0a03c, 0xf7e3c0, 0xf2b84b, 0x4fa3c7, 0xfff6e3, 0xf08f7a],
  [0x4fa3c7, 0x5fc2b0, 0xffffff, 0x3f7fd0, 0xf3d36b, 0xb8dbe6, 0xf7e3c0],
  [0xf2a6b8, 0xc9a8e0, 0xf7e3c0, 0xffffff, 0xe8708a, 0x8fc7d8, 0xf6cfa0],
  [0xf3d36b, 0xbfd98a, 0xffffff, 0xf0b060, 0x7fb8a0, 0xf7e3c0, 0xe9e0a0],
];

export const redes: TownMapLook = {
  postcard,
  miniature,
  light: { sky: 0xfff0e0, ground: 0x8a70c8, skyStrength: 1.75, sun: 0xffd9a6, sunStrength: 2.6 },
  sea: { deep: 0x2f7f96, shallow: 0x74bfb8, crest: 0xd9f0e8 },
  plaza: { kind: 'rose', side: 5.4, color: 0x5fb3b8 },
  guises: {
    percebes: { role: 'marea', active: 'flood' },
    berberechos: { role: 'charcos', active: 'burst', troupe: SPILLS },
    moncho: { role: 'pintor' },
    xabaril: { role: 'evaristo', size: 1.3 },
  },
  town: { coats: COATS, roofs: zones.map(({ tones }) => tones.wall), styles: [houses, houses, houses, houses] },
  zones,
  farewell,
  buildBoat: (shape, x, z, index, side) => shape.placed([x, SEA_LEVEL - 0.08, z], index * 1.9 + side, (boat) => rowingBoat(boat, HULLS[(index + side) % HULLS.length], index % 2 === 0)),
};
