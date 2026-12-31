import type { ItemId } from '../../sim/tricks/types';
import { ShapeBuilder } from '../core/ShapeBuilder';

type Draw = (shape: ShapeBuilder) => unknown;

const TILTED: [number, number, number] = [Math.PI / 2, 0, 0];

export const ITEM_SHAPES: Record<ItemId, Draw> = {
  queimada: (shape) => shape.cylinder(0.42, 0.26, 0.3, 10, 0xb5673c).cone(0.22, 0.5, 6, 0x6ec8ff, { at: [0, 0.38, 0], glow: 0.6 }),
  paraugas: (shape) => shape.cone(0.5, 0.3, 8, 0xe8452f, { at: [0, 0.2, 0] }).cylinder(0.04, 0.04, 0.6, 5, 0x1b1230, { at: [0, -0.1, 0] }),
  allo: (shape) => [-0.28, 0, 0.28].forEach((x) => shape.ball(0.2, 0xfff6e3, { at: [x, Math.abs(x) * 0.6, 0] }, 7, 5)),
  herbas: (shape) => shape.cylinder(0.2, 0.22, 0.46, 8, 0x8fd16a).cylinder(0.08, 0.08, 0.28, 6, 0x2f6b34, { at: [0, 0.34, 0] }),
  pemento: (shape) => shape.cone(0.24, 0.62, 7, 0x5fae3f, { turn: [Math.PI, 0, 0.3] }).cylinder(0.05, 0.05, 0.2, 5, 0x2f6b34, { at: [-0.08, 0.36, 0] }),
  platano: (shape) => [0, 1, 2, 3].forEach((leg) => shape.cone(0.12, 0.5, 5, 0xffd34d, { at: [Math.sin((leg * Math.PI) / 2) * 0.24, 0, Math.cos((leg * Math.PI) / 2) * 0.24], turn: [Math.PI / 2, 0, (-leg * Math.PI) / 2] })),
  orballo: (shape) => shape.ball(0.28, 0xc3cde2, {}, 8, 5).ball(0.2, 0xc3cde2, { at: [0.28, -0.05, 0] }, 7, 5).ball(0.2, 0xc3cde2, { at: [-0.28, -0.05, 0] }, 7, 5),
  vieira: (shape) => [-0.5, -0.25, 0, 0.25, 0.5].forEach((lean, index) => shape.box([0.2, 0.62 - Math.abs(index - 2) * 0.06, 0.12], index % 2 ? 0xffc7a8 : 0xff8a5c, { at: [-Math.sin(lean) * 0.3, Math.cos(lean) * 0.3 - 0.24, 0], turn: [0, 0, lean] }, 0.02)),
  tinta: (shape) => shape.cone(0.24, 0.5, 7, 0xc79be8, { at: [0, 0.2, 0] }).ball(0.2, 0x1b1230, { at: [0, -0.12, 0] }, 7, 5),
  polbo: (shape) => shape.cylinder(0.46, 0.46, 0.1, 12, 0xc4935a, { at: [0, -0.15, 0] }).ring(0.2, 0.09, 0xd8567a, { at: [0, 0.1, 0] }, 10, 5),
};

export function fairBasket(shape: ShapeBuilder): ShapeBuilder {
  return shape
    .cylinder(0.56, 0.42, 0.4, 8, 0xd9a35c, { at: [0, 0.2, 0] })
    .box([0.9, 0.12, 0.9], 0xe8452f, { at: [0, 0.44, 0], turn: [0, Math.PI / 4, 0] })
    .box([0.46, 0.14, 0.46], 0xfff6e3, { at: [0, 0.5, 0], turn: [0, Math.PI / 4, 0] })
    .ring(0.44, 0.05, 0x8a5a33, { at: [0, 0.5, 0] }, 12, 5);
}

export function flameRing(shape: ShapeBuilder): ShapeBuilder {
  shape.ring(0.85, 0.06, 0x6ec8ff, { turn: TILTED, glow: 0.7 }, 20, 5);
  for (let flame = 0; flame < 8; flame++) {
    const turn = (flame / 8) * Math.PI * 2;
    shape.cone(0.12, 0.4, 5, 0x6ec8ff, { at: [Math.sin(turn) * 0.85, 0.2, Math.cos(turn) * 0.85], glow: 0.7 });
  }
  return shape;
}

export function openHand(shape: ShapeBuilder): ShapeBuilder {
  shape.box([0.44, 0.4, 0.14], 0xf3c6a5);
  for (const finger of [-0.16, -0.05, 0.06, 0.17]) shape.box([0.09, 0.34, 0.12], 0xf3c6a5, { at: [finger, 0.34, 0] }, 0.02);
  return shape.box([0.26, 0.1, 0.12], 0xf3c6a5, { at: [0.3, 0.02, 0], turn: [0, 0, 0.6] }, 0.02);
}

export type PropId = 'basket' | 'flames' | 'hand' | 'ring' | 'thrown' | 'fire' | 'arm' | 'sucker' | 'puddle';

export const PROP_SHAPES: Record<PropId, Draw> = {
  basket: fairBasket,
  flames: flameRing,
  hand: openHand,
  ring: (shape) => shape.ring(0.65, 0.07, 0xff6b3d, { turn: TILTED }, 20, 5),
  thrown: (shape) => shape.ball(0.24, 0x8a4a24, {}, 7, 5),
  fire: (shape) => shape.cone(0.7, 2.4, 8, 0xff6b3d, { at: [0, 0, 1.4], turn: [-Math.PI / 2, 0, 0], glow: 0.6 }).cone(0.4, 1.6, 7, 0xffd34d, { at: [0, 0.32, 1], turn: [-Math.PI / 2, 0, 0], glow: 0.8 }),
  arm: (shape) => shape.box([0.3, 0.24, 1], 0xd8567a),
  sucker: (shape) => shape.ball(0.34, 0xd8567a, {}, 7, 5).ball(0.14, 0xfff6e3, { at: [0, 0.26, 0] }, 6, 4),
  puddle: (shape) => shape.cylinder(0.9, 0.9, 0.03, 14, 0x6fb4d8).ring(0.9, 0.05, 0xdfe6f2, { turn: TILTED }, 18, 4),
};
