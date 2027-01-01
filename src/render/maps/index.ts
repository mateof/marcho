import type { BufferGeometry } from 'three';
import type { BubbleId, Place } from '../../i18n/bubbles';
import type { ChaserKind, HazardKind, MapId } from '../../sim/types';
import type { ShapeBuilder } from '../core/ShapeBuilder';
import type { DecalKind } from '../maze/Decals';
import type { Chance, Pen } from '../maze/floorTextures';
import type { TownLook } from '../maze/TownView';
import type { KindLook } from '../roles';
import { castros } from './castros';
import { corme } from './corme';
import { coruna } from './coruna';
import { porto } from './porto';
import { redes } from './redes';
import { santiago } from './santiago';
import { vigo } from './vigo';

export interface WallShapes {
  run(variant: number): BufferGeometry;
  post(): BufferGeometry;
}

export interface Landmark {
  width: number;
  out: number;
  build(shape: ShapeBuilder, x: number, z: number): void;
}

type ShoreRing = readonly [out: number, y: number, color: number];

export interface ZoneLook {
  place: Place;
  tones: { wall: number };
  floor: { joints: number; paint(pen: Pen, chance: Chance): void };
  shore: readonly [ShoreRing, ShoreRing, ShoreRing, ShoreRing, ShoreRing, ShoreRing];
  isWild: boolean;
  isWet: boolean;
  landmarks: readonly Landmark[];
}

export interface WalledZone extends ZoneLook {
  walls: { near: WallShapes; far: WallShapes };
}

export type FourOf<Zone> = readonly [Zone, Zone, Zone, Zone];
export type ZoneLooks = FourOf<ZoneLook>;
export type WalledZones = FourOf<WalledZone>;

export interface LightLook {
  sky: number;
  ground: number;
  skyStrength: number;
  sun: number;
  sunStrength: number;
}

export interface SeaLook {
  deep: number;
  shallow: number;
  crest: number;
}

export interface LandLook {
  fields: readonly number[];
  hill: number;
  oak: number;
  trunk: number;
  mist: number;
}

export interface PlazaLook {
  kind: DecalKind;
  side: number;
  color: number;
}

export type Spot = (across: number, out: number) => readonly [x: number, z: number];

export type Guise = Partial<KindLook> & Pick<KindLook, 'role'> & { shout?: BubbleId };

interface ShownLook {
  guises: Partial<Record<HazardKind | ChaserKind, Guise>>;
  postcard: string;
  miniature: string;
  light: LightLook;
  rain?: number;
  plaza: PlazaLook;
  farewell(shape: ShapeBuilder, spot: Spot, isEastWest: boolean, zone: number): void;
}

interface Seaside {
  sea: SeaLook;
  land?: undefined;
  buildBoat(shape: ShapeBuilder, x: number, z: number, index: number, side: number): void;
}

interface Inland {
  land: LandLook;
  sea?: undefined;
  buildBoat?: undefined;
}

type Surroundings = Seaside | Inland;

export type WalledLook = ShownLook & Surroundings & { town: null; zones: WalledZones };

export type TownMapLook = ShownLook & Surroundings & { town: TownLook; zones: ZoneLooks };

export type MapLook = WalledLook | TownMapLook;

const LOOKS: Partial<Record<MapId, MapLook>> = {
  porto,
  coruna,
  vigo,
  castros,
  corme,
  redes,
  santiago,
};

export function lookOf(map: MapId): MapLook {
  const look = LOOKS[map];
  if (!look) throw new Error(`The map ${map} has no look`);
  return look;
}

export function guiseOf(map: MapId, kind: string): Guise | undefined {
  const { guises } = lookOf(map);
  return Object.hasOwn(guises, kind) ? guises[kind as HazardKind | ChaserKind] : undefined;
}

export const shoutFor = (map: MapId, chaser: ChaserKind): BubbleId => guiseOf(map, chaser)?.shout ?? 'passDog';

export const shownAs = (map: MapId, kind: string): string => guiseOf(map, kind)?.role ?? kind;
