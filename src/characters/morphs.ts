export const MOUTHS = ['effort', 'scare', 'dizzy', 'laugh'] as const;
export type Mouth = (typeof MOUTHS)[number];

export const MORPHS = [
  'blink',
  'wide',
  'lookX',
  'lookY',
  'browUp',
  'browAngry',
  'browSad',
  'browSkew',
  ...MOUTHS,
  'spiral',
  'prop',
] as const;

export const PLAYER_MORPHS = [...MORPHS, 'patched'] as const;

export type Morph = (typeof MORPHS)[number];
