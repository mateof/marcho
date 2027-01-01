import type { HazardVariantId } from './hazards';
import { rulesOf } from './maps';
import type { ChaserKind, Difficulty, HazardKind, HelperKind, MapId, NeighbourKind } from './types';

export const KIND_VARIANTS: Record<HazardKind, readonly HazardVariantId[]> = {
  centola: ['gate', 'gateQuick'],
  navallas: ['spikes', 'spikesQuick'],
  pementos: ['fire', 'fireLong'],
  lector: ['laserLow', 'laserDouble'],
  moncho: ['barLow', 'barLowQuick', 'barHigh'],
  polbo: ['gaze'],
  necoras: ['patrol'],
  berberechos: ['sinking'],
  percebes: ['wave'],
  balbina: ['dance'],
  remedios: ['bakerPeel'],
  fuco: ['rope'],
  herminia: ['greeting'],
  peliqueiro: ['parade'],
  chelo: ['van'],
};

export const LOOKS: Partial<Record<HazardKind, number>> = { herminia: 2 };

const KINDS = new Map(
  Object.entries(KIND_VARIANTS).flatMap(([kind, variants]) =>
    variants.map((variant): [HazardVariantId, HazardKind] => [variant, kind as HazardKind]),
  ),
);

export const GENTLE_ROUNDS = 2;

export function wholeRound(round: number): number {
  return Number.isFinite(round) ? Math.max(0, Math.floor(round)) : 0;
}

export function castFor(difficulty: Difficulty, asked: number, map: MapId = 'porto'): NeighbourKind[] {
  const { chasers, bosses, sea, town, helpers } = rulesOf(map).cast;
  const round = wholeRound(asked);
  const turn = round % 3;
  const isGentle = difficulty === 'easy' && round < GENTLE_ROUNDS;
  return [chasers[round % 2], ...bosses[isGentle ? 0 : turn], ...sea[turn], ...town[turn], helpers[turn]];
}

export function chaserOf(cast: readonly NeighbourKind[]): ChaserKind {
  return cast.includes('cans') ? 'cans' : 'xabaril';
}

export function helperOf(cast: readonly NeighbourKind[]): HelperKind {
  return cast.includes('quico') ? 'quico' : 'farruco';
}

export function kindOf(variant: HazardVariantId): HazardKind {
  const kind = KINDS.get(variant);
  if (!kind) throw new Error(`Nobody plays the hazard ${variant}`);
  return kind;
}
