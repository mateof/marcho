import { dorna } from '../../kit/landmarks/shore';
import { SEA_LEVEL } from '../../maze/coast';
import type { WalledLook } from '../index';
import { farewell } from './landmarks/farewell';
import { miniature } from './miniature';
import postcard from './postcard.webp';
import { zones } from './zones';

const SAILS = [0xe0463f, 0x3f7fd0, 0xf0b53a, 0x2f9c86];

export const porto: WalledLook = {
  postcard,
  miniature,
  light: { sky: 0xfff0de, ground: 0x7a63c4, skyStrength: 1.75, sun: 0xffdfb0, sunStrength: 2.7 },
  sea: { deep: 0x1b5f86, shallow: 0x3fa7ad, crest: 0xbfe6df },
  plaza: { kind: 'rose', side: 5.4, color: 0xffc27a },
  guises: {},
  town: null,
  zones,
  farewell,
  buildBoat: (shape, x, z, index, side) => dorna(shape, x, SEA_LEVEL - 0.15, z, index * 1.3 + side, SAILS[(index + side) % SAILS.length], index % 2 === 0),
};
