import { Color } from 'three';
import { PALETTE } from './palette';

export const INK_HEAD = 'uniform vec3 inkColor;';

export const inkUniform = (): { inkColor: { value: Color } } => ({ inkColor: { value: new Color(PALETTE.ink) } });
