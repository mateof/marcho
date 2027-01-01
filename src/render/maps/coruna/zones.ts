import { landmark } from '../../kit/landmark';
import { gabledHouse } from '../../kit/landmarks/buildings';
import { pine } from '../../kit/landmarks/trees';
import { MATERIALS } from '../../kit/materials';
import { shore } from '../../kit/shores';
import type { Landmark, ZoneLook, ZoneLooks } from '../index';
import { blownSand, oldSlabs, paleGranite, seaGrass } from './floors';
import { galleryBlock, glassFront, yachtMasts } from './landmarks/marina';
import { clockSquare, terraceTables } from './landmarks/oldTown';
import { bentLamp, flippedParasol, seaRail, surfboards } from './landmarks/promenade';
import { gorse, kiteRock, tower } from './landmarks/tower';
import { TONES } from './tones';

const glassHouse = (floors: number, coat: number): Landmark => landmark(3.2, 5.8, (shape) => glassFront(shape, 0, { width: 2.9, floors, panes: 6, coat }));
const stoneHouse = (coat: number, floors: number, hasGallery = false): Landmark => landmark(2.8, 5.8, (shape) => gabledHouse(shape, 0, { width: 2.5, depth: 2.1, floors, coat, tiles: TONES.tile, hasGallery }));

const marina: ZoneLook = {
  place: 'marina',
  tones: { wall: TONES.zinc },
  floor: { joints: 0xc4ced4, paint: paleGranite },
  shore: shore('quay', [0xcfd6d8, 0xdbe2e4, 0xd2dadd, 0xc0cbd0, 0x8f9fae, 0x43586b]),
  isWild: false,
  isWet: false,
  landmarks: [landmark(7.8, 6, galleryBlock), landmark(4.4, 5, yachtMasts), glassHouse(3, 0xe9f0f2), glassHouse(4, 0xfff6e3), glassHouse(2, 0xf3eee2)],
};

const cidadevella: ZoneLook = {
  place: 'cidadevella',
  tones: { wall: TONES.tile },
  floor: { joints: 0xc9b898, paint: oldSlabs },
  shore: shore('shortQuay', [0xe0d4bc, 0xebe1cd, 0xe4d8c0, 0xd6c8ab, MATERIALS.stone, 0x6d6478]),
  isWild: false,
  isWet: false,
  landmarks: [landmark(7, 6, clockSquare), landmark(4, 5, terraceTables), stoneHouse(0xbfae94, 3), stoneHouse(0xd3c4aa, 2, true), stoneHouse(0xc9b99e, 3)],
};

const torre: ZoneLook = {
  place: 'torre',
  tones: { wall: 0x6a7b44 },
  floor: { joints: 0xd3dc9c, paint: seaGrass },
  shore: shore('meadow', [0xc9d493, 0xa9bb72, 0x93ab62, 0x80975a, 0x7f7c6c, 0x4f6a72]),
  isWild: true,
  isWet: false,
  landmarks: [
    landmark(7.4, 6.6, tower),
    landmark(4.2, 5.2, gorse),
    landmark(4, 5.6, kiteRock),
    landmark(4.2, 5.4, gorse, 2.2),
    landmark(3, 6.2, (shape) => pine(shape, 3.6)),
  ],
};

const paseo: ZoneLook = {
  place: 'paseo',
  tones: { wall: TONES.rail },
  floor: { joints: 0xefd39c, paint: blownSand },
  shore: shore('beach', [0xefd39c, 0xf2dbaa, 0xf3dfb4, 0xe8cd98, 0xc9ab78, 0x3f8f96]),
  isWild: true,
  isWet: false,
  landmarks: [landmark(6.2, 5.4, bentLamp), landmark(4.6, 5, seaRail), landmark(3.8, 5.6, surfboards), landmark(3.8, 5.6, flippedParasol), landmark(4.6, 5, seaRail)],
};

export const zones: ZoneLooks = [marina, cidadevella, torre, paseo];
