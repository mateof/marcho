import type { MapLook } from '../../src/render/maps';
import { porto } from '../../src/render/maps/porto';
import type { MapRules } from '../../src/sim/maps';
import type { MazeRules } from '../../src/sim/maze/rules';
import { MAP_IDS, type MapId } from '../../src/sim/types';

interface RulesModule {
  PLAYABLE_MAPS: readonly MapId[];
  rulesOf(map: MapId): MapRules;
}

interface LooksModule {
  lookOf(map: MapId): MapLook;
  shownAs(map: MapId, kind: string): string;
}

export const TRIALS: readonly MapId[] = MAP_IDS.filter((id) => id !== 'porto');

const TRIAL_WALLS = [0x2f6f8f, 0x8a3f5c, 0x56684a, 0x7a4b2a, 0x3f4f9a, 0x5b4460];

function trialLook(map: MapId): MapLook {
  const order = MAP_IDS.indexOf(map);
  const [first, second, third, fourth] = porto.zones;
  const wall = TRIAL_WALLS[order - 1];
  if (porto.land) throw new Error('Porto Marchar has no sea');
  return {
    ...porto,
    miniature: `<path d="M8 56V28l24-18 24 18v28z" fill="hsl(${order * 51} 70% 60%)"/>`,
    postcard: `trial-${map}.webp`,
    light: { ...porto.light, sun: wall },
    sea: { ...porto.sea, deep: wall },
    zones: [{ ...second, tones: { wall } }, third, fourth, first],
  };
}

export function withTrialRules<Real extends RulesModule>(real: Real, trials: readonly MapId[]): Real {
  const rules = real.rulesOf('porto');
  const trial: MapRules = {
    ...rules,
    loopShare: 0.6,
    blocks: { longest: 4 },
    relief: { hills: 5, top: 4, drops: { easy: 1, normal: 2, hard: 3 } },
    streams: { leaps: { easy: 1, normal: 1, hard: 1 }, fords: 1, bridges: 1 },
    cast: { ...rules.cast, chasers: ['cans', 'xabaril'] },
  };
  return {
    ...real,
    PLAYABLE_MAPS: MAP_IDS.filter((id) => real.PLAYABLE_MAPS.includes(id) || trials.includes(id)),
    rulesOf: (map: MapId) => (trials.includes(map) ? trial : real.rulesOf(map)),
  };
}

export function withTrialMazes<Real extends RulesModule>(real: Real, mazes: Partial<Record<MapId, MazeRules>>): Real {
  const { cast } = real.rulesOf('porto');
  return {
    ...real,
    rulesOf: (map: MapId): MapRules => {
      const maze = mazes[map];
      return maze ? { ...maze, cast } : real.rulesOf(map);
    },
  };
}

export function withTrialLooks<Real extends LooksModule>(real: Real, trials: readonly MapId[]): Real {
  return {
    ...real,
    lookOf: (map: MapId) => (trials.includes(map) ? trialLook(map) : real.lookOf(map)),
    shownAs: (map: MapId, kind: string) => real.shownAs(trials.includes(map) ? 'porto' : map, kind),
  };
}
