import { createHash } from 'node:crypto';
import { type BufferAttribute, type BufferGeometry, type Mesh, MeshBasicMaterial } from 'three';
import { poseAt } from '../../src/characters/animation/Animator';
import { TRINKET_KINDS } from '../../src/characters/animation/trinkets';
import { CAST, type Role, ROLE_IDS, trinketsOf } from '../../src/characters/cast';
import { PEOPLE, PERSON_IDS } from '../../src/characters/people';
import type { Detail } from '../../src/characters/Sculpt';
import { TrinketModels } from '../../src/characters/TrinketModels';
import { BODIES, EXTRAS, HEADS, type Outfit, SHOES, THREADS } from '../../src/characters/wardrobe/pieces';
import { ShapeBuilder } from '../../src/render/core/ShapeBuilder';
import { lookOf, type MapLook } from '../../src/render/maps';
import type { Pen } from '../../src/render/maze/floorTextures';
import { Land } from '../../src/render/maze/Land';
import { variantsOf } from '../../src/render/maze/TownView';
import { WALL_VARIANTS } from '../../src/render/maze/wallLayout';
import { PLAYABLE_MAPS, UPCOMING_MAPS } from '../../src/sim/maps';
import { nextRandom } from '../../src/sim/random';

const DETAILS: readonly Detail[] = ['race', 'close'];
const INSTANTS = 12;
const BOATS = 10;
const GARMENTS = { head: HEADS, body: BODIES, extra: EXTRAS, shoes: SHOES, thread: THREADS } as const;

type Report = (name: string, looks: unknown) => void;

const digest = (content: string | Uint8Array): string => createHash('sha256').update(content).digest('hex').slice(0, 16);

const numbersOf = ({ array }: Pick<BufferAttribute, 'array'>): string => digest(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));

const shapeOf = (geometry: BufferGeometry): unknown => [
  Object.entries(geometry.attributes).map(([name, attribute]) => [name, numbersOf(attribute as BufferAttribute)]),
  geometry.index && numbersOf(geometry.index),
  (geometry.morphAttributes.position ?? []).map((morph) => numbersOf(morph as BufferAttribute)),
];

function built(draw: (shape: ShapeBuilder) => void): unknown {
  const shape = new ShapeBuilder();
  draw(shape);
  return shapeOf(shape.build());
}

function strokesOf(paint: (pen: Pen, chance: () => number) => void): unknown {
  const strokes: unknown[] = [];
  const pen = new Proxy({}, {
    get: (_, name) => (...values: unknown[]) => void strokes.push([name, values]),
    set: (_, name, value) => strokes.push([name, value]) > 0,
  }) as Pen;
  const random = { seed: 4021 };
  paint(pen, () => nextRandom(random));
  return strokes;
}

function reportMap(map: string, look: MapLook, report: Report): void {
  const { light, sea, land, plaza, guises, town } = look;
  report(`${map} colours`, [light, land ?? sea, plaza, guises, town && [town.coats, town.roofs]]);
  town?.styles.forEach((style, zone) => {
    const isShared = new Set(town.styles).size === 1;
    if (isShared && zone > 0) return;
    for (const [name, model] of Object.entries(style)) {
      variantsOf(model).forEach(({ build, others: _, ...measures }, variant) => report([isShared ? `${map} house ${name}` : `${map} ${look.zones[zone].place} house ${name}`, ...(variant ? [variant + 1] : [])].join(' '), [measures, shapeOf(build())]));
    }
  });
  if (look.sea) for (let index = 0; index < BOATS; index++) report(`${map} boat ${index}`, built((shape) => look.buildBoat(shape, 3.1, -7.3, index, index % 4)));
  if (look.land) report(`${map} land`, shapeOf(new Land(40, 7, look.land, new MeshBasicMaterial()).mesh.geometry));
  look.zones.forEach(({ place, tones, floor, shore, isWet, isWild, landmarks }, zone) => {
    report(`${map} ${place} colours`, [tones, floor.joints, isWet, isWild]);
    report(`${map} ${place} shore`, shore);
    report(`${map} ${place} floor`, strokesOf(floor.paint));
    landmarks.forEach(({ width, out, build }, index) => report(`${map} ${place} landmark ${index}`, [width, out, built((shape) => build(shape, 3.1, -7.3))]));
    for (const isEastWest of [true, false]) {
      report(`${map} ${place} farewell ${isEastWest ? 'across' : 'along'}`, built((shape) => look.farewell(shape, (across, out) => [across + 1.3, out + 20.7], isEastWest, zone)));
    }
  });
  if (look.town) return;
  for (const { place, walls } of look.zones) {
    for (const [distance, { run, post }] of Object.entries(walls)) {
      report(`${map} ${place} wall ${distance} post`, shapeOf(post()));
      for (let variant = 0; variant < WALL_VARIANTS; variant++) report(`${map} ${place} wall ${distance} ${variant}`, shapeOf(run(variant)));
    }
  }
}

function reportCharacters(report: Report): void {
  for (const id of ROLE_IDS) {
    const role: Role = CAST[id];
    const sculpted = (detail: Detail, outfit?: Outfit): unknown => shapeOf(role.sculpt(outfit, detail).build(role.bones.map(({ name }) => name), role.morphs));
    for (const detail of DETAILS) report(`character ${id} ${detail}`, sculpted(detail));
    for (const [name, clip] of Object.entries(role.clips)) {
      const instants = Array.from({ length: INSTANTS + 1 }, (_, index) => (clip.seconds * index) / INSTANTS);
      report(`clip ${id} ${name}`, [clip.seconds, clip.loops, instants.map((seconds) => [poseAt(clip, seconds), trinketsOf(id, name, seconds)])]);
    }
  }
  for (const id of PERSON_IDS) {
    const { bones, morphs, sculpt } = CAST[id];
    for (const [part, garments] of Object.entries(GARMENTS)) {
      for (const garment of garments) {
        const outfit: Outfit = { ...PEOPLE[id].outfit, [part]: garment };
        report(`garment ${part} ${garment} on ${id}`, DETAILS.map((detail) => shapeOf(sculpt(outfit, detail).build(bones.map(({ name }) => name), morphs))));
      }
    }
  }
  for (const kind of TRINKET_KINDS) {
    const models = new TrinketModels(new MeshBasicMaterial());
    models.show([{ kind, at: [0, 0, 0], turn: [0, 0, 0], size: 1 }]);
    report(`trinket ${kind}`, shapeOf((models.group.children[0] as Mesh).geometry));
  }
}

export function lookOfEveryPiece(): Record<string, string> {
  const pieces: Record<string, string> = {};
  const report: Report = (name, looks) => {
    if (name in pieces) throw new Error(`Two pieces are called ${name}`);
    pieces[name] = digest(JSON.stringify(looks));
  };
  for (const map of [...PLAYABLE_MAPS, ...UPCOMING_MAPS]) reportMap(map, lookOf(map), report);
  reportCharacters(report);
  return pieces;
}
