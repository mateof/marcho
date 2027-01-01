import { MATERIALS } from '../../kit/materials';

export const TONES = {
  tile: 0x9c4733,
  slate: 0x58699a,
  hedge: 0x456f47,
  containerTop: 0x24597f,
  granite: 0xa79f93,
  paleGranite: 0xc9bba6,
  trim: 0xe4dac6,
  rampart: 0x7c796f,
  bauble: 0xc8303f,
  gold: MATERIALS.brass,
} as const;

export const CONTAINERS = [0xa33d2c, 0x24597f, 0x2a6456, 0x6a4a7a, 0x8a5520, 0x4d5c2e] as const;
export const BULBS = [MATERIALS.lamp, 0xffc46b, MATERIALS.lamp, 0xff9a6b] as const;
