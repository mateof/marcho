import type { MazeRules } from '../maze/rules';
import { type ChaserKind, type HazardKind, type HelperKind, MAP_IDS, type MapId } from '../types';
import { corme } from './corme';
import { castros } from './castros';
import { coruna } from './coruna';
import { porto } from './porto';
import { redes } from './redes';

export interface CastPools {
  chasers: readonly ChaserKind[];
  bosses: readonly (readonly HazardKind[])[];
  sea: readonly (readonly HazardKind[])[];
  town: readonly (readonly HazardKind[])[];
  helpers: readonly HelperKind[];
}

export interface MapRules extends MazeRules {
  cast: CastPools;
}

const RULES_BY_MAP: Partial<Record<MapId, MapRules>> = {
  porto,
  coruna,
  corme,
  redes,
  castros,
};

export const UPCOMING_MAPS: readonly MapId[] = [];
export const PLAYABLE_MAPS: readonly MapId[] = MAP_IDS.filter((id) => RULES_BY_MAP[id] && !UPCOMING_MAPS.includes(id));

export function rulesOf(map: MapId): MapRules {
  const rules = RULES_BY_MAP[map];
  if (!rules) throw new Error(`The map ${map} has no rules`);
  return rules;
}
