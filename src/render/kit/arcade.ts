import type { ShapeBuilder } from '../core/ShapeBuilder';
import { MATERIALS } from './materials';
import { type Corner, faces } from './solids';

interface Arcade {
  x?: number;
  z: number;
  width: number;
  height: number;
  out: number;
  bays: number;
  pillar: number;
  head?: 'arch' | 'lintel';
}

interface ArcadeColours {
  stone: number;
  back?: number;
  step?: number;
  glow?: number;
}

export const ARCADE_STEP = 0.1;
const LEDGE = 0.06;
const CUTS = 4;
const CROWN = 0.16;

type Quad = readonly [Corner, Corner, Corner, Corner];

function archHead(span: number, height: number): readonly Quad[] {
  const rise = Math.min(span / 2, height * 0.4);
  const spring = height * (1 - CROWN) - rise;
  const curve = Array.from({ length: CUTS + 1 }, (_, cut) => {
    const turn = Math.PI * (1 - cut / CUTS);
    return [(Math.cos(turn) * span) / 2, spring + Math.sin(turn) * rise] as const;
  });
  return curve.slice(1).map(([x, y], index): Quad => {
    const [beforeX, beforeY] = curve[index];
    return [[beforeX, beforeY, 0], [x, y, 0], [x, height, 0], [beforeX, height, 0]];
  });
}

const ledge = (width: number, height: number, out: number): readonly Quad[] => {
  const half = width / 2;
  return [
    [[-half, 0, out], [half, 0, out], [half, height, out], [-half, height, out]],
    [[-half, height, out], [half, height, out], [half, height, 0], [-half, height, 0]],
  ];
};

const column = (width: number, height: number, out: number): readonly Quad[] => {
  const half = width / 2;
  return [
    [[-half, 0, out], [half, 0, out], [half, height, out], [-half, height, out]],
    [[half, 0, out], [half, 0, 0], [half, height, 0], [half, height, out]],
    [[-half, 0, 0], [-half, 0, out], [-half, height, out], [-half, height, 0]],
  ];
};

export function arcade(shape: ShapeBuilder, { x = 0, z, width, height, out, bays, pillar, head = 'arch' }: Arcade, { stone, back = MATERIALS.door, step = MATERIALS.lime, glow = 0 }: ArcadeColours): void {
  const pitch = (width - pillar) / bays;
  const span = pitch - pillar;
  shape.panel(width, height, back, { at: [x, height / 2, z + 0.012] });
  shape.add(faces(ledge(width, ARCADE_STEP, out + LEDGE)), step, { at: [x, 0, z], glow });
  shape.add(faces(ledge(width + LEDGE, LEDGE, out + LEDGE)), stone, { at: [x, height, z], glow });
  for (let pillars = 0; pillars <= bays; pillars++) shape.add(faces(column(pillar, height, out)), stone, { at: [x + (pillars - bays / 2) * pitch, 0, z], glow });
  const beam = height * CROWN;
  for (let bay = 0; bay < bays; bay++) {
    const at = x + (bay + 0.5 - bays / 2) * pitch;
    if (head === 'arch') shape.add(faces(archHead(span, height)), stone, { at: [at, 0, z + out], glow });
    else shape.panel(span, beam, stone, { at: [at, height - beam / 2, z + out], glow });
  }
}
