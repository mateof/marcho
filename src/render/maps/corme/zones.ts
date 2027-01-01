import { landmark } from '../../kit/landmark';
import { gabledHouse } from '../../kit/landmarks/buildings';
import { netRacks } from '../../kit/landmarks/shore';
import { MATERIALS } from '../../kit/materials';
import { shore } from '../../kit/shores';
import type { Landmark, ZoneLook, ZoneLooks } from '../index';
import { bareRock, patchedCement, softSand, wetQuay } from './floors';
import { alleyLaundry, thinHouse } from './landmarks/alleys';
import { littleLighthouse, reef } from './landmarks/cape';
import { cannery, fishBoxes, trapPile } from './landmarks/harbour';
import { grownDune, strandedDorna, upturned } from './landmarks/sands';
import { TONES } from './tones';

const house = (coat: number, floors: number): Landmark => landmark(2.1, 5.8, (shape) => gabledHouse(shape, 0, { width: 1.8, depth: 2.1, floors, coat, tiles: TONES.tile }));

const carreixos: ZoneLook = {
  place: 'carreixos',
  tones: { wall: TONES.tile },
  floor: { joints: 0xdad6cc, paint: patchedCement },
  shore: shore('shortQuay', [0xd6d2c8, 0xe0dcd2, 0xd9d5ca, 0xc9c5ba, MATERIALS.stone, 0x5f6876]),
  isWild: false,
  isWet: false,
  landmarks: [landmark(6.4, 5.9, thinHouse), landmark(4.2, 5, alleyLaundry), house(MATERIALS.lime, 3), house(TONES.sky, 2)],
};

const peirao: ZoneLook = {
  place: 'peirao',
  tones: { wall: TONES.quay },
  floor: { joints: 0xb4c9ca, paint: wetQuay },
  shore: shore('quay', [0xcfdedc, 0xdbe7e5, 0xcddcda, 0xb9cccc, 0x8397a5, 0x43586b]),
  isWild: false,
  isWet: true,
  landmarks: [landmark(7.4, 6, cannery), landmark(4, 5, trapPile), landmark(4.4, 5.4, (shape) => netRacks(shape, [MATERIALS.net, MATERIALS.tannedNet])), landmark(4.4, 5, fishBoxes)],
};

const cabo: ZoneLook = {
  place: 'cabo',
  tones: { wall: TONES.rock },
  floor: { joints: 0xc6ccc8, paint: bareRock },
  shore: shore('meadow', [0xc8cec9, 0xbac2bd, 0xa6b0ac, 0x8d9a9c, 0x67757f, 0x35505c]),
  isWild: true,
  isWet: false,
  landmarks: [landmark(7.2, 6.4, littleLighthouse), landmark(4, 5.6, reef(0.2)), landmark(4, 5.8, reef(1.7), 2.6), landmark(4, 6.2, reef(3))],
};

const areal: ZoneLook = {
  place: 'areal',
  tones: { wall: TONES.dune },
  floor: { joints: 0xf0d8a6, paint: softSand },
  shore: shore('beach', [0xf0d8a6, 0xf3dfb4, 0xf3e3bd, 0xe8d09c, 0xc9ab78, 0x3f8f96]),
  isWild: true,
  isWet: false,
  landmarks: [landmark(6.2, 5.8, strandedDorna), landmark(4.4, 5.4, grownDune), landmark(4.4, 5.4, upturned(TONES.red, 0.3)), landmark(4.4, 5.6, upturned(0x5fa8a0, -0.4))],
};

export const zones: ZoneLooks = [carreixos, peirao, cabo, areal];
