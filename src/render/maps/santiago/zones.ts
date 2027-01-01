import { landmark } from '../../kit/landmark';
import { MATERIALS } from '../../kit/materials';
import { shore } from '../../kit/shores';
import type { ZoneLook, ZoneLooks } from '../index';
import { arcadeSlabs, gravel, marketSlabs, squareSlabs } from './floors';
import { camelliaTrees, greatOak, lampPost } from './landmarks/park';
import { fountain, goldenHouse, marketNave, porchRow, stalls, twinTowers } from './landmarks/town';
import { TONES } from './tones';

const soportais: ZoneLook = {
  place: 'soportais',
  tones: { wall: TONES.tile },
  floor: { joints: 0xcdd2db, paint: arcadeSlabs },
  shore: shore('meadow', [0xcdd2db, 0xbfcbb8, 0xa3b98a, 0x8aa474, 0x77756c, 0x4a5f72]),
  isWild: false,
  isWet: true,
  landmarks: [landmark(7.4, 6, porchRow), landmark(4, 5.2, fountain)],
};

const prazagrande: ZoneLook = {
  place: 'prazagrande',
  tones: { wall: TONES.gilded },
  floor: { joints: 0xe4dac4, paint: squareSlabs },
  shore: shore('meadow', [0xe4dac4, 0xd3d2ae, 0xadbc88, 0x8ea673, 0x77756c, 0x4a5f72]),
  isWild: false,
  isWet: true,
  landmarks: [landmark(6.6, 6.4, twinTowers), landmark(5, 6, goldenHouse), landmark(4, 5.2, fountain)],
};

const mercado: ZoneLook = {
  place: 'mercado',
  tones: { wall: TONES.awning },
  floor: { joints: 0xe3deda, paint: marketSlabs },
  shore: shore('meadow', [0xe3deda, 0xccd2b8, 0xa9bb8a, 0x8ca574, MATERIALS.stone, 0x4a5f72]),
  isWild: false,
  isWet: true,
  landmarks: [landmark(6.8, 5.8, marketNave), landmark(5.6, 5.2, stalls)],
};

const alameda: ZoneLook = {
  place: 'alameda',
  tones: { wall: TONES.leaf },
  floor: { joints: 0xe6d3a8, paint: gravel },
  shore: shore('meadow', [0xd2cf98, 0xabba78, 0x94a868, 0x7f945e, 0x77756c, 0x4a5f72]),
  isWild: true,
  isWet: false,
  landmarks: [landmark(5.4, 6, greatOak), landmark(5, 5.4, camelliaTrees), landmark(1.4, 5, lampPost)],
};

export const zones: ZoneLooks = [soportais, prazagrande, mercado, alameda];
