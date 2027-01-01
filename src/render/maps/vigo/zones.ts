import { landmark } from '../../kit/landmark';
import { crane, netRacks } from '../../kit/landmarks/shore';
import { pine } from '../../kit/landmarks/trees';
import { MATERIALS } from '../../kit/materials';
import { shore } from '../../kit/shores';
import type { ZoneLook, ZoneLooks } from '../index';
import { concrete, hillGrass, pavingTiles, wornSlabs } from './floors';
import { domedCorner, lightArch, lightTree } from './landmarks/avenue';
import { batea, containerYard, gantry } from './landmarks/docks';
import { arcadeRow, sailorHouse, upturnedBoat } from './landmarks/harbour';
import { fortressGate, topiaryRow, topiarySheep } from './landmarks/hill';
import { TONES } from './tones';

const berbes: ZoneLook = {
  place: 'berbes',
  tones: { wall: TONES.tile },
  floor: { joints: 0xc3b7a2, paint: wornSlabs },
  shore: shore('quay', [0xd8cebc, 0xe2d9c8, 0xd9cfbd, 0xc6bba7, 0x9a9184, 0x545068]),
  isWild: false,
  isWet: false,
  landmarks: [
    landmark(7.4, 6, arcadeRow),
    landmark(4, 5, upturnedBoat),
    landmark(3.4, 5.8, (shape) => sailorHouse(shape, 0, { width: 3, bays: 2, floors: 2, coat: 0xb5ab9c })),
    landmark(4.6, 5.4, (shape) => netRacks(shape, [MATERIALS.net, MATERIALS.tannedNet])),
  ],
};

const ensanche: ZoneLook = {
  place: 'ensanche',
  tones: { wall: TONES.slate },
  floor: { joints: 0xd2c6ae, paint: pavingTiles },
  shore: shore('shortQuay', [0xe3dac9, 0xece4d6, 0xe3dac9, 0xd2c8b4, MATERIALS.stone, 0x5f5a78]),
  isWild: false,
  isWet: false,
  landmarks: [landmark(7.4, 6, domedCorner), landmark(3.8, 5.4, lightTree), landmark(4.8, 5, lightArch)],
};

const porto: ZoneLook = {
  place: 'porto',
  tones: { wall: TONES.containerTop },
  floor: { joints: 0xcfdadc, paint: concrete },
  shore: shore('quay', [0xc6d1d4, 0xd2dcdf, 0xc8d3d6, 0xb4c1c6, 0x84939e, 0x3f5468]),
  isWild: false,
  isWet: false,
  landmarks: [landmark(8.4, 5.6, gantry), landmark(5, 5.4, containerYard), landmark(5, 13.6, batea), landmark(6.4, 5, (shape) => crane(shape, -1.4, 0, 1))],
};

const monte: ZoneLook = {
  place: 'monte',
  tones: { wall: TONES.hedge },
  floor: { joints: 0xd5da9f, paint: hillGrass },
  shore: shore('meadow', [0xcbd29a, 0xabba78, 0x94a868, 0x7f945e, 0x77756c, 0x4a5f72]),
  isWild: true,
  isWet: false,
  landmarks: [landmark(8, 6.8, fortressGate), landmark(3.4, 5.4, topiarySheep), landmark(3, 6.2, (shape) => pine(shape, 3.8)), landmark(4.6, 5.4, topiaryRow)],
};

export const zones: ZoneLooks = [berbes, ensanche, porto, monte];
