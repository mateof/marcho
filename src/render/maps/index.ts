import type { BufferGeometry } from 'three';
import type { Place } from '../../i18n/bubbles';
import type { MapId } from '../../sim/types';
import type { ShapeBuilder } from '../core/ShapeBuilder';
import type { DecalKind } from '../maze/Decals';
import type { Chance, Pen } from '../maze/floorTextures';
import { porto } from './porto';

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
  tones: { wall: number; floor: number };
  walls: { near: WallShapes; far: WallShapes };
  floor: { joints: number; paint(pen: Pen, chance: Chance): void };
  shore: readonly [ShoreRing, ShoreRing, ShoreRing, ShoreRing, ShoreRing, ShoreRing];
  isWild: boolean;
  isWet: boolean;
  landmarks: readonly Landmark[];
}

export type ZoneLooks = readonly [ZoneLook, ZoneLook, ZoneLook, ZoneLook];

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

export interface PlazaLook {
  kind: DecalKind;
  side: number;
  color: number;
}

export type Spot = (across: number, out: number) => readonly [x: number, z: number];

export interface MapLook {
  postcard: string;
  miniature: string;
  light: LightLook;
  sea: SeaLook;
  plaza: PlazaLook;
  zones: ZoneLooks;
  farewell(shape: ShapeBuilder, spot: Spot, isEastWest: boolean): void;
  buildBoat(shape: ShapeBuilder, x: number, z: number, index: number, side: number): void;
}

const LOOKS: Partial<Record<MapId, MapLook>> = {
  porto,
};

export function lookOf(map: MapId): MapLook {
  const look = LOOKS[map];
  if (!look) throw new Error(`The map ${map} has no look`);
  return look;
}
