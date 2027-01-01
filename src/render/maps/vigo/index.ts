import { dorna, rowingBoat } from '../../kit/landmarks/shore';
import { SEA_LEVEL } from '../../maze/coast';
import type { Troupe } from '../../roles';
import type { TownMapLook } from '../index';
import { styles } from './houses';
import { farewell } from './landmarks/farewell';
import { miniature } from './miniature';
import postcard from './postcard.webp';
import { CONTAINERS, TONES } from './tones';
import { zones } from './zones';

const HULLS = [0x2f6f9a, TONES.bauble, 0xfff6e3, 0x2f8f6a];

const BELLS: Troupe = {
  count: 4,
  spots: [[-3.75, -1.02, 0], [-3.75, 1.02, 0], [3.75, -1.02, 0], [3.75, 1.02, 0]],
};

const COATS = [
  [TONES.granite, 0xb5ab9c, 0xc4bba9, 0x9c9488, 0xd6ccb8, 0xaea28f],
  [TONES.paleGranite, 0xd8ccb8, 0xbfae96, 0xe2d6c0, 0xcbb9a0, 0xd2c3b4],
  CONTAINERS,
  [TONES.rampart, 0x8c887c, 0x9a958a, 0x848076, 0xa39e90],
];

export const vigo: TownMapLook = {
  postcard,
  miniature,
  light: { sky: 0xd3dcff, ground: 0x6a60b8, skyStrength: 1.8, sun: 0xffb08a, sunStrength: 2.7 },
  sea: { deep: 0x274a8a, shallow: 0x5f93c8, crest: 0xffe6d6 },
  plaza: { kind: 'rose', side: 5.4, color: TONES.bauble },
  guises: {
    percebes: { role: 'bola', active: 'jingle', faces: 'corridor', troupe: BELLS, roller: 'boladenadal' },
    lector: { role: 'luces' },
    xabaril: { role: 'sebesaurio', size: 1.3 },
  },
  town: { coats: COATS, roofs: zones.map(({ tones }) => tones.wall), styles },
  zones,
  farewell,
  buildBoat: (shape, x, z, index, side) => {
    const hull = HULLS[(index + side) % HULLS.length];
    if (index % 2 === 0) dorna(shape, x, SEA_LEVEL - 0.15, z, index * 1.3 + side, hull, true);
    else shape.placed([x, SEA_LEVEL - 0.08, z], index * 1.9 + side, (boat) => rowingBoat(boat, hull));
  },
};
