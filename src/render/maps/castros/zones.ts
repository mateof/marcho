import type { Place } from '../../../i18n/bubbles';
import { landmark } from '../../kit/landmark';
import { haystack } from '../../kit/landmarks/farm';
import { pine } from '../../kit/landmarks/trees';
import { shore } from '../../kit/shores';
import type { ZoneLook, ZoneLooks } from '../index';
import { coarseSand, hilltopGrass, rampartEarth, troddenEarth } from './floors';
import { digSite, fortGate, greatHut, greatRock, shoreRocks, standingSlabs, village, watchtower } from './landmarks';
import { TONES } from './tones';

const stack = landmark(2.6, 5.6, (shape) => haystack(shape, 0, 0));
const tree = landmark(3, 6.2, (shape) => pine(shape, 3.6));
const slabs = landmark(4.2, 5.2, standingSlabs);

const zone = (place: Place, wall: number, joints: number, paint: ZoneLook['floor']['paint'], edge: ZoneLook['shore'], landmarks: ZoneLook['landmarks']): ZoneLook => ({ place, tones: { wall }, floor: { joints, paint }, shore: edge, isWild: true, isWet: false, landmarks });
const meadow = (near: number, middle: number, far: number): ZoneLook['shore'] => shore('meadow', [near, middle, far, 0x8a9f5c, 0x7f7c6c, 0x4f6a72]);

export const zones: ZoneLooks = [
  zone('croa', TONES.slab, 0xcfe08a, hilltopGrass, meadow(0xcfe08a, 0xb4cb72, 0x9dba66), [landmark(7, 6.4, greatHut), slabs, tree, stack]),
  zone('muralla', TONES.darkSlab, 0xdcc79a, rampartEarth, meadow(0xdcc79a, 0xc9b886, 0xa9b06e), [landmark(7.4, 6.2, fortGate), slabs, landmark(3.4, 5.8, (shape) => watchtower(shape)), tree]),
  zone('cabanas', TONES.thatch, 0xefddb8, troddenEarth, meadow(0xefddb8, 0xd9cc96, 0xb4bd78), [landmark(7.6, 6, village), landmark(4.4, 5.6, digSite), stack, tree]),
  zone('con', TONES.rock, 0xe2dacb, coarseSand, shore('beach', [0xe2dacb, 0xe9e2d4, 0xece6da, 0xd6ccb8, 0xa8a294, 0x3f8f96]), [landmark(7.2, 6.4, greatRock), landmark(4.6, 5.6, shoreRocks), landmark(4.6, 5.6, shoreRocks, 2.4)]),
];
