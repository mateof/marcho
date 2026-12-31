import { BufferGeometry, Float32BufferAttribute, LatheGeometry, Vector2, Vector3 } from 'three';
import type { ItemId } from '../../sim/tricks/types';
import { PALETTE } from '../core/palette';
import type { ShapeBuilder, Triple } from '../core/ShapeBuilder';
import { type Draw, drawn, outlined } from './outline';

const CLAY = 0xb5673c;
const BLUE_FLAME = 0x6ec8ff;
const PALE_FLAME = 0xd6f3ff;
const CLOTH = 0xe8452f;
const GARLIC = 0xfff6e3;
const PEEL = 0xffd34d;
const PIMENTON = 0xc8371f;
const ARM = 0xd8567a;
const SUCKER = 0xffd9cf;
const WICKER = 0xd9a35c;
const DARK_WICKER = 0x8a5a33;
const WHITE = 0xffffff;
const LYING: Triple = [Math.PI / 2, 0, 0];
const GORES = 8;

type Profile = readonly (readonly [out: number, up: number])[];

const lathe = (profile: Profile, sides: number): BufferGeometry => new LatheGeometry(profile.map(([out, up]) => new Vector2(out, up)), sides);

function facesOf(corners: readonly Vector3[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners.flatMap(({ x, y, z }) => [x, y, z]), 3));
  geometry.computeVertexNormals();
  return geometry;
}

function warped(source: BufferGeometry, move: (point: Vector3) => Vector3): BufferGeometry {
  const places = source.getAttribute('position');
  const point = new Vector3();
  for (let index = 0; index < places.count; index++) places.setXYZ(index, ...move(point.fromBufferAttribute(places, index)).toArray());
  source.computeVertexNormals();
  return source;
}

function tube(points: readonly Triple[], radii: readonly number[], sides: number): BufferGeometry {
  const middles = points.map((point) => new Vector3(...point));
  const rings = middles.map((middle, index) => {
    const along = middles[Math.min(index + 1, middles.length - 1)].clone().sub(middles[Math.max(index - 1, 0)]).normalize();
    const out = new Vector3(0, 0, 1).cross(along).normalize();
    const up = along.clone().cross(out);
    return Array.from({ length: sides }, (_, side) => {
      const turn = (side / sides) * Math.PI * 2;
      return middle.clone().addScaledVector(out, Math.cos(turn) * radii[index]).addScaledVector(up, Math.sin(turn) * radii[index]);
    });
  });
  const corners = rings.slice(1).flatMap((ring, index) =>
    ring.flatMap((corner, side) => {
      const next = (side + 1) % sides;
      const under = rings[index];
      return [under[side], under[next], ring[next], under[side], ring[next], corner];
    }),
  );
  return facesOf(corners);
}

const FLAME: Profile = [[0, 0], [0.17, 0.14], [0.13, 0.32], [0, 0.66]];

const CORE: Profile = [[0, 0.06], [0.09, 0.15], [0, 0.4]];

const leaning = (profile: Profile, sides: number, lean: number): BufferGeometry => warped(lathe(profile, sides), (point) => point.setX(point.x + point.y ** 2 * lean));

const POT: Profile = [[0, -0.36], [0.24, -0.36], [0.43, -0.14], [0.4, 0.08], [0.47, 0.13]];

const claySides = (shape: ShapeBuilder): unknown => shape.add(lathe(POT, 8), CLAY);

function potDetails(shape: ShapeBuilder): void {
  shape.add(lathe([[0.45, 0.11], [0, 0.11]], 8), 0x274a9c, { glow: 0.2 });
  for (const side of [-1, 1]) shape.box([0.18, 0.1, 0.12], 0x8f4c2a, { at: [side * 0.5, 0, 0], turn: [0, 0, side * 0.4] }, 0.02);
}

const ladle = (shape: ShapeBuilder): unknown => shape.rod([0.12, 0.05, 0.14], [0.5, 0.58, 0.2], 0.045, 4, 0xf0c98a);

function canopy(shape: ShapeBuilder): void {
  const rings: Profile = [[0, 0.36], [0.4, 0.2], [0.72, -0.12]];
  const corner = (ring: number, gore: number, lift = 0): Vector3 => {
    const turn = (gore / GORES) * Math.PI * 2;
    return new Vector3(Math.sin(turn) * rings[ring][0], rings[ring][1] + lift, Math.cos(turn) * rings[ring][0]);
  };
  for (let gore = 0; gore < GORES; gore++) {
    const top = [corner(0, gore), corner(1, gore), corner(1, gore + 1)];
    const hem = corner(2, gore + 0.5, 0.07).multiply(new Vector3(0.9, 1, 0.9));
    const low = [corner(1, gore), corner(2, gore), hem, corner(1, gore), hem, corner(1, gore + 1), corner(1, gore + 1), hem, corner(2, gore + 1)];
    const inside = [...top, corner(1, gore), corner(2, gore), corner(1, gore + 1), corner(1, gore + 1), corner(2, gore), corner(2, gore + 1)].map((point) => point.setY(point.y - 0.025)).reverse();
    shape.add(facesOf(top.map((point) => point.clone().setY(point.y + 0.025))), gore % 2 ? CLOTH : PALETTE.cal);
    shape.add(facesOf(low), gore % 2 ? PALETTE.cal : CLOTH);
    shape.add(facesOf(inside), PALETTE.ink);
  }
}

function crook(shape: ShapeBuilder): void {
  shape.rod([0, 0.3, 0], [0, -0.62, 0], 0.045, 5, PALETTE.ink).rod([0, -0.6, 0], [0.16, -0.68, 0], 0.05, 5, DARK_WICKER).rod([0.16, -0.68, 0], [0.2, -0.54, 0], 0.05, 5, DARK_WICKER);
}

const BULB: Profile = [[0, -0.22], [0.17, -0.16], [0.21, 0], [0.1, 0.16], [0.03, 0.3]];

const bulb = (shape: ShapeBuilder, at: Triple, size: number, sides = 5): unknown => shape.add(lathe(BULB, sides), GARLIC, { at, scale: [size, size, size], glow: 0.12 });

function garlicString(shape: ShapeBuilder): void {
  shape.rod([-0.42, 0.44, 0], [0.42, 0.44, 0], 0.075, 5, 0xc9a567);
  bulb(shape, [-0.37, 0.08, 0], 1);
  bulb(shape, [0.37, 0.08, 0], 1);
  bulb(shape, [0, -0.24, 0.04], 1.15);
  shape.rod([0, 0.44, 0], [0, 0.02, 0.02], 0.045, 4, 0xc9a567);
}

function bottle(shape: ShapeBuilder): void {
  shape.add(lathe([[0, -0.48], [0.25, -0.48], [0.27, -0.06], [0.1, 0.16], [0.1, 0.34]], 8), 0x8fd16a, { glow: 0.2 });
  shape.cylinder(0.13, 0.11, 0.18, 6, 0xc08a4e, { at: [0, 0.42, 0] });
}

function sprig(shape: ShapeBuilder): void {
  shape.rod([0, -0.4, 0.25], [0, 0.02, 0.2], 0.022, 3, 0x2f6b34);
  for (const [side, up] of [[-1, -0.28], [1, -0.2], [-1, -0.12], [1, -0.04]]) shape.rod([0, up - 0.06, 0.26], [side * 0.14, up + 0.04, 0.25], 0.035, 3, 0x2f6b34);
}

function pepper(shape: ShapeBuilder): void {
  const bent = warped(lathe([[0, -0.52], [0.09, -0.42], [0.21, -0.1], [0.27, 0.16], [0.17, 0.3], [0, 0.24]], 7), (point) => point.setX(point.x + (point.y - 0.2) ** 2 * 0.42));
  shape.add(bent, 0x5fae3f);
  shape.rod([0.02, 0.24, 0], [-0.06, 0.42, 0], 0.06, 5, 0x2f6b34).rod([-0.06, 0.42, 0], [-0.2, 0.52, 0], 0.05, 5, 0x2f6b34);
}

function skin(shape: ShapeBuilder): void {
  const stations = [[0.05, 0.15, 0.09], [0.26, 0.09, 0.12], [0.52, -0.03, 0.075], [0.66, -0.04, 0]] as const;
  for (let leg = 0; leg < 4; leg++) {
    const turn = (leg / 4) * Math.PI * 2 + Math.PI / 4;
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const corner = (station: number, side: number): Vector3 => {
      const [out, up, wide] = stations[station];
      const across = [1, 0, -1, 0][side % 4] * wide;
      const above = [0, 0.05, 0, -0.03][side % 4] * (wide > 0 ? 1 : 0);
      return new Vector3(sin * out + cos * across, up + above, cos * out - sin * across);
    };
    const corners: Vector3[] = [];
    for (let station = 0; station < stations.length - 1; station++) {
      for (let side = 0; side < 4; side++) {
        const [a, b, c, d] = [corner(station, side), corner(station, side + 1), corner(station + 1, side + 1), corner(station + 1, side)];
        corners.push(a, b, d);
        if (station < stations.length - 2) corners.push(b, c, d);
      }
    }
    shape.add(facesOf(corners), leg % 2 ? PEEL : 0xf5bd35, { glow: 0.1 });
  }
  shape.cylinder(0.05, 0.13, 0.3, 5, PEEL, { at: [0, 0.26, 0] });
}

const peelTip = (shape: ShapeBuilder): unknown => shape.cylinder(0.055, 0.06, 0.08, 5, 0x6b4a1f, { at: [0, 0.44, 0] });

function halfPeeled(shape: ShapeBuilder): void {
  shape.add(tube([[0.3, -0.54, 0], [0.16, -0.42, 0], [0.01, -0.2, 0], [-0.04, 0.06, 0]], [0.05, 0.13, 0.17, 0.17], 6), PEEL, { glow: 0.1 });
  shape.add(tube([[-0.04, 0.02, 0], [0, 0.26, 0], [0.12, 0.46, 0], [0.22, 0.56, 0]], [0.12, 0.13, 0.1, 0.01], 6), GARLIC, { glow: 0.2 });
  shape.add(tube([[-0.12, 0.08, 0.02], [-0.3, 0.12, 0.04], [-0.44, -0.06, 0.04], [-0.46, -0.3, 0.04]], [0.08, 0.1, 0.09, 0.01], 4), 0xf5bd35, { glow: 0.1 });
  shape.add(tube([[0.06, 0.08, 0.02], [0.26, 0.1, 0.04], [0.42, -0.06, 0.04], [0.46, -0.26, 0.04]], [0.08, 0.1, 0.09, 0.01], 4), 0xf5bd35, { glow: 0.1 });
}

const bananaTip = (shape: ShapeBuilder): unknown => shape.rod([0.27, -0.52, 0], [0.35, -0.58, 0], 0.055, 5, 0x6b4a1f);

function cloud(shape: ShapeBuilder): void {
  shape.ball(0.34, 0xdfe6f2, { at: [0, 0.1, 0], glow: 0.15 }, 8, 4);
  shape.ball(0.24, 0xc3cde2, { at: [0.36, -0.02, 0], glow: 0.15 }, 6, 4);
  shape.ball(0.24, 0xc3cde2, { at: [-0.36, -0.02, 0], glow: 0.15 }, 6, 4);
}

function grumpyFace(shape: ShapeBuilder): void {
  for (const side of [-1, 1]) {
    shape.panel(0.22, 0.07, PALETTE.ink, { at: [side * 0.15, 0.21, 0.36], turn: [0, 0, side * 0.42] });
    shape.panel(0.08, 0.11, PALETTE.ink, { at: [side * 0.13, 0.06, 0.37] });
  }
}

const drops: Draw = (shape) => [-0.3, 0, 0.3].forEach((x, index) => shape.rod([x + 0.05, -0.26 - (index % 2) * 0.05, 0.05], [x - 0.03, -0.48 - (index % 2) * 0.05, 0.05], 0.035, 3, BLUE_FLAME, 0.5));

const RIBS = 7;

function scallop(shape: ShapeBuilder): void {
  const rim = (step: number, side: number): Vector3 => {
    const turn = (step / (RIBS * 2) - 0.5) * 2.3;
    const isRidge = step % 2 === 1;
    const reach = (isRidge ? 0.68 : 0.6) - Math.abs(turn) * 0.06;
    return new Vector3(Math.sin(turn) * reach, Math.cos(turn) * reach - 0.3, side * (isRidge ? 0.11 : 0.05));
  };
  const root = (side: number): Vector3 => new Vector3(0, -0.34, side * 0.07);
  for (let step = 0; step < RIBS * 2; step++) {
    const color = Math.floor(step / 2) % 2 ? 0xffc7a8 : 0xff8a5c;
    shape.add(facesOf([root(1), rim(step + 1, 1), rim(step, 1), root(-1), rim(step, -1), rim(step + 1, -1)]), color);
    shape.add(facesOf([rim(step, 1), rim(step + 1, 1), rim(step + 1, -1), rim(step, 1), rim(step + 1, -1), rim(step, -1)]), 0xffe0cc);
  }
  shape.box([0.42, 0.16, 0.16], 0xf47a4c, { at: [0, -0.34, 0] }, 0.04);
}

function squid(shape: ShapeBuilder): void {
  shape.add(lathe([[0.15, -0.12], [0.22, 0], [0.2, 0.2], [0.11, 0.42], [0, 0.58]], 7), 0xc79be8);
  shape.add(facesOf([[0, 0.56, 0], [-0.32, 0.26, 0], [0, 0.22, 0.03], [0, 0.56, 0], [0, 0.22, -0.03], [-0.32, 0.26, 0], [0, 0.56, 0], [0, 0.22, 0.03], [0.32, 0.26, 0], [0, 0.56, 0], [0.32, 0.26, 0], [0, 0.22, -0.03]].map(([x, y, z]) => new Vector3(x, y, z))), 0xa776d0);
  for (const [x, lean] of [[-0.15, -0.35], [-0.05, -0.1], [0.05, 0.1], [0.15, 0.35]]) shape.cone(0.055, 0.34, 4, 0xb487dc, { at: [x * 1.25, -0.25, 0], turn: [0, 0, Math.PI + lean] });
}

function squidEyes(shape: ShapeBuilder): void {
  for (const side of [-1, 1]) {
    shape.ball(0.085, WHITE, { at: [side * 0.12, 0.02, 0.17], glow: 0.3 }, 5, 4);
    shape.ball(0.05, PALETTE.ink, { at: [side * 0.115, 0.03, 0.24] }, 4, 3);
  }
}

const disc: Draw = (shape) => shape.cylinder(0.56, 0.5, 0.12, 8, 0xc4935a, { at: [0, -0.02, 0] });

function curledArm(shape: ShapeBuilder): void {
  const curl = (share: number): Triple => {
    const turn = Math.PI * 1.12 - share * 4.9;
    const out = 0.29 - share * 0.13;
    return [Math.cos(turn) * out - 0.02, 0.36 + Math.sin(turn) * out * 1.15, 0.04 + share * 0.05];
  };
  const steps = [0, 1, 2, 3, 4, 5, 6, 7];
  shape.add(tube(steps.map((step) => curl(step / 7)), steps.map((step) => (step === 7 ? 0.01 : 0.125 - step * 0.011)), 5), ARM);
}

function pimenton(shape: ShapeBuilder): void {
  shape.add(lathe([[0.46, 0.055], [0, 0.055]], 8), 0x9a6b38);
  for (const [x, z] of [[0.36, -0.12], [0.2, 0.33], [-0.08, 0.4]]) shape.cone(0.055, 0.06, 3, PIMENTON, { at: [x, 0.08, z] });
  for (const [x, y, z] of [[-0.29, 0.44, 0.16], [-0.1, 0.65, 0.17], [0.14, 0.6, 0.16]]) shape.panel(0.08, 0.08, SUCKER, { at: [x, y, z + 0.02], turn: [0, 0, Math.PI / 4], glow: 0.2 });
}

export const ITEM_SHAPES: Record<ItemId, () => BufferGeometry> = {
  queimada: () =>
    outlined((shape) => {
      claySides(shape);
      shape.add(leaning(FLAME, 6, 0.24), BLUE_FLAME, { glow: 0.7 });
    }, (shape) => {
      potDetails(shape);
      shape.add(leaning(CORE, 5, 0.2), PALE_FLAME, { at: [0, 0, 0.12], glow: 0.7 });
      ladle(shape);
    }),
  paraugas: () => outlined(canopy, crook),
  allo: () => outlined(garlicString),
  herbas: () => outlined(bottle, sprig),
  pemento: () => outlined(pepper),
  platano: () => outlined(halfPeeled, bananaTip),
  orballo: () => outlined(cloud, (shape) => {
    grumpyFace(shape);
    drops(shape);
  }),
  vieira: () => outlined(scallop),
  tinta: () => outlined(squid, squidEyes),
  polbo: () => outlined((shape) => {
    disc(shape);
    curledArm(shape);
  }, pimenton),
};

function basket(shape: ShapeBuilder): void {
  shape.add(lathe([[0.42, 0], [0.56, 0.36]], 8), WICKER);
  shape.add(lathe([[0.6, 0.35], [0.49, 0.46]], 8), DARK_WICKER);
  shape.add(lathe([[0.49, 0.46], [0.4, 0.12], [0, 0.12]], 8), 0x6b4526);
}

function checkedCloth(shape: ShapeBuilder): void {
  const dome = (across: number, along: number): Vector3 => {
    const [x, z] = [(across - 2) * 0.27, (along - 2) * 0.27];
    return new Vector3(x, 0.17 - (x * x + z * z) * 0.38, z);
  };
  for (let across = 0; across < 4; across++) {
    for (let along = 0; along < 4; along++) {
      const [a, b, c, d] = [dome(across, along), dome(across, along + 1), dome(across + 1, along + 1), dome(across + 1, along)];
      shape.add(facesOf([a, b, c, a, c, d]), (across + along) % 2 ? CLOTH : PALETTE.cal);
    }
  }
}

function openHand(shape: ShapeBuilder): void {
  shape.box([0.24, 0.24, 0.09], WHITE, { at: [0, 0.12, 0] }, 0.03);
  for (const [x, long, lean] of [[-0.11, 0.17, 0.24], [-0.038, 0.21, 0.08], [0.038, 0.2, -0.08], [0.11, 0.16, -0.24]]) shape.box([0.062, long, 0.075], WHITE, { at: [x * 1.18, 0.24 + long / 2, 0], turn: [0, 0, lean] }, 0.02);
  shape.box([0.065, 0.17, 0.075], WHITE, { at: [0.17, 0.14, 0], turn: [0, 0, -0.95] }, 0.02);
}

function rolledSleeve(shape: ShapeBuilder): void {
  shape.ring(0.082, 0.034, PALETTE.cal, { at: [0, -0.13, 0], turn: LYING }, 6, 3);
  shape.ring(0.09, 0.034, 0xdfd2b8, { at: [0, -0.18, 0], turn: LYING }, 6, 3);
}

function collar(shape: ShapeBuilder): void {
  for (let clove = 0; clove < 8; clove++) {
    const turn = (clove / 8) * Math.PI * 2 + Math.PI / 8;
    const [x, z] = [Math.sin(turn), Math.cos(turn)];
    shape.ball(0.095, GARLIC, { at: [x * 0.31, z * -0.06, z * 0.3], glow: 0.14 }, 5, 3);
  }
}

function chestnut(shape: ShapeBuilder): void {
  shape.ball(0.24, 0x8a3f22, { scale: [1, 0.95, 0.8] }, 7, 5);
  shape.cone(0.06, 0.12, 5, 0x5b2817, { at: [0, 0.25, 0] });
}

function loaf(shape: ShapeBuilder): void {
  shape.ball(0.28, 0xd98f45, { scale: [1.15, 0.78, 0.92] }, 8, 5);
  shape.ball(0.12, 0xf0bd74, { at: [0, 0.2, 0] }, 6, 4);
}

function raxoPiece(shape: ShapeBuilder): void {
  shape.add(lathe([[0.15, -0.32], [0.17, 0], [0.15, 0.32]], 6), ARM, { turn: LYING });
}

const suckers: Draw = (shape) => [-0.14, 0.14].forEach((z) => shape.panel(0.1, 0.1, SUCKER, { at: [z * 0.5, 0.185, z], turn: [-Math.PI / 2, 0, Math.PI / 4], glow: 0.2 }));

const raxoTip: Draw = (shape) => shape.add(warped(lathe([[0, -0.2], [0.17, -0.1], [0.12, 0.2], [0, 0.44]], 6), (point) => point.setX(point.x + Math.max(0, point.y) ** 2 * 0.5)), ARM, { turn: LYING });

function coil(shape: ShapeBuilder): void {
  shape.ring(0.3, 0.075, ARM, { turn: LYING }, 8, 3);
  shape.ring(0.29, 0.07, ARM, { at: [0, 0.13, 0], turn: [Math.PI / 2 + 0.16, 0, 0] }, 8, 3);
}

export const PROP_SHAPES = {
  peel: () => outlined(skin, peelTip),
  basket: () => drawn(basket),
  cloth: () => drawn(checkedCloth),
  pot: () => drawn((shape) => {
    claySides(shape);
    potDetails(shape);
  }),
  ladle: () => drawn(ladle),
  flame: () => drawn((shape) => {
    shape.add(leaning(FLAME, 6, 0.24), BLUE_FLAME, { glow: 0.7 });
    shape.add(leaning(CORE, 5, 0.2), PALE_FLAME, { at: [0, 0, 0.1], glow: 0.7 });
  }),
  fire: () => outlined((shape) => shape.add(leaning(FLAME, 6, 0.24), 0xff5200, { glow: 0.15 }), (shape) => shape.add(leaning(CORE, 5, 0.2), 0xffc400, { at: [0, 0, -0.11], glow: 0.15 }), 0.045),
  umbrella: () => drawn((shape) => {
    canopy(shape);
    crook(shape);
  }),
  collar: () => drawn(collar),
  hand: () => outlined(openHand, null, 0.02),
  sleeve: () => drawn(rolledSleeve),
  chestnut: () => outlined(chestnut),
  loaf: () => outlined(loaf),
  raxo: () => outlined(raxoPiece, suckers, 0.04),
  raxoTip: () => outlined(raxoTip, null, 0.04),
  coil: () => drawn(coil),
  dot: () => drawn((shape) => shape.ball(0.5, WHITE, {}, 6, 4)),
  drop: () => drawn((shape) => shape.rod([0, -0.22, 0], [0, 0.22, 0], 0.045, 3, 0x8fd8ff, 0.5)),
  toothpick: () => drawn((shape) => shape.rod([0, -0.3, 0], [0, 0.3, 0], 0.03, 4, 0xf0d9a8)),
} as const satisfies Record<string, () => BufferGeometry>;

export type PropId = keyof typeof PROP_SHAPES;
