import type { ShapeBuilder } from '../../core/ShapeBuilder';
import { CLOTHES, MATERIALS } from '../../kit/materials';
import { haystack } from '../porto/landmarks/corredoira';
import { bunting } from '../porto/landmarks/praza';
import type { Landmark, ZoneLook, ZoneLooks } from '../index';
import { pressedSand, squareTiles, troddenGrass, wetSlabs } from './floors';
import { boathouse, emigrantHouse, gabledHouse, palm, threeTallHouses } from './landmarks/buildings';
import { cabbages, granaryWithLaundry, pines } from './landmarks/gardens';
import { laundry, netRacks, pots, rowingBoat } from './landmarks/shore';

const [white, red, blue, yellow] = CLOTHES;

const landmark = (width: number, out: number, draw: (shape: ShapeBuilder) => void, turn = 0): Landmark => ({ width, out, build: (shape, x, z) => shape.placed([x, 0, z], turn, draw) });
const house = (coat: number, tiles: number, floors: number, hasGallery = false): Landmark => landmark(2.8, 5.8, (shape) => gabledHouse(shape, 0, { width: 2.5, depth: 2.1, floors, coat, tiles, hasGallery }));
const drying = (colours: readonly number[]): Landmark => landmark(4.2, 5, (shape) => laundry(shape, [-1.9, 0], [1.9, 0], 2.1, colours));
const beached = (color: number, turn: number): Landmark => landmark(3.8, 5.6, (shape) => rowingBoat(shape, color, false), turn);

const cores: ZoneLook = {
  place: 'cores',
  tones: { wall: 0xa0462a },
  floor: { joints: 0xf8ebd3, paint: pressedSand },
  shore: [[0, 0, 0xe6d2ac], [1.4, 0, 0xeddab6], [5, 0, 0xead6b0], [9.2, 0, 0xdcc6a0], [9.5, 0.02, MATERIALS.stone], [9.7, -2, 0x6d6478]],
  isWild: false,
  isWet: false,
  landmarks: [
    landmark(6.8, 5.9, threeTallHouses),
    drying([white, blue, red, yellow]),
    house(0xf7e3c0, 0xb5502c, 2),
    landmark(6.2, 5.2, (shape) => netRacks(shape, [MATERIALS.net, MATERIALS.tannedNet, MATERIALS.net])),
    house(0xf0a03c, 0xa8472c, 3, true),
    house(0x5fc2b0, 0xbb5a34, 2),
  ],
};

const beiramar: ZoneLook = {
  place: 'beiramar',
  tones: { wall: 0x744d49 },
  floor: { joints: 0xb9cfcb, paint: wetSlabs },
  shore: [[0, 0, 0xc6d8d4], [1.4, 0, 0xd2e2de], [4.6, -0.05, 0xe6dcc0], [8, -0.4, 0xdccda6], [10.6, -0.85, 0xb7a988], [13.5, -2, 0x4f8f90]],
  isWild: true,
  isWet: true,
  landmarks: [
    landmark(5.6, 5, boathouse),
    landmark(6.2, 5.6, (shape) => netRacks(shape, [MATERIALS.tannedNet, MATERIALS.net, 0xb5623c])),
    beached(0x3f7fd0, 0.4),
    landmark(3.4, 4.6, pots),
    beached(0xf0b53a, -0.5),
    house(0xffffff, MATERIALS.tile, 2, true),
    landmark(4.4, 5.4, (shape) => netRacks(shape, [MATERIALS.net, MATERIALS.net])),
  ],
};

const praza: ZoneLook = {
  place: 'praza',
  tones: { wall: 0x8f4a3a },
  floor: { joints: 0xdcc8c4, paint: squareTiles },
  shore: [[0, 0, 0xe0cdc8], [1.4, 0, 0xecdad4], [5, 0, 0xe8d5cf], [9.2, 0, 0xdbc6c0], [9.5, 0.02, MATERIALS.stone], [9.7, -2, 0x6d6478]],
  isWild: false,
  isWet: false,
  landmarks: [
    landmark(8.6, 6, emigrantHouse),
    house(0xc9a8e0, MATERIALS.tile, 2),
    landmark(5.6, 4.6, (shape) => bunting(shape, 0, 0, 5.2, 3)),
    house(0xf7e3c0, 0x9a4c34, 3, true),
    landmark(3.4, 5.6, (shape) => palm(shape, 0, 0, 5)),
    house(0x8fc7d8, MATERIALS.tile, 2),
  ],
};

const hortas: ZoneLook = {
  place: 'hortas',
  tones: { wall: 0x6b6034 },
  floor: { joints: 0xe6e6bc, paint: troddenGrass },
  shore: [[0, 0, 0xcfd096], [1.4, 0, 0xb0c07c], [5, 0.05, 0x98b06c], [9, -0.1, 0x86a062], [10.6, -0.7, 0x8a7f66], [12.5, -2, 0x4f6a62]],
  isWild: true,
  isWet: false,
  landmarks: [
    landmark(5.8, 5.4, granaryWithLaundry),
    landmark(4.2, 5.2, cabbages),
    landmark(4.4, 6.2, pines),
    house(0xf3d36b, 0x8a6236, 2),
    landmark(3, 5.6, (shape) => haystack(shape, 0, 0)),
    landmark(4.4, 6.4, pines, 2.4),
    landmark(4.2, 5, cabbages),
  ],
};

export const zones: ZoneLooks = [cores, beiramar, praza, hortas];
