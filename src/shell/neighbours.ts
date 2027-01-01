import type { Messages } from '../i18n/messages';
import type { NeighbourId } from '../i18n/neighbours';
import { shownAs } from '../render/maps';
import { PLAYABLE_MAPS, rulesOf } from '../sim/maps';
import type { MapId } from '../sim/types';
import type { IconName } from '../ui/dom';

export type Verb = 'jump' | 'wait' | 'still' | 'use' | 'run' | 'look' | 'under';

export const VERBS: Record<Verb, { icon: IconName; label: keyof Messages }> = {
  jump: { icon: 'jump', label: 'verbJump' },
  wait: { icon: 'wait', label: 'verbWait' },
  still: { icon: 'still', label: 'verbStill' },
  use: { icon: 'use', label: 'verbUse' },
  run: { icon: 'run', label: 'verbRun' },
  look: { icon: 'look', label: 'verbLook' },
  under: { icon: 'under', label: 'verbUnder' },
};

export const NEIGHBOUR_GROUPS: readonly { label: keyof Messages; members: readonly NeighbourId[] }[] = [
  { label: 'groupChase', members: ['xabaril', 'evaristo', 'guerreiro', 'sebesaurio', 'cans', 'tuna'] },
  { label: 'groupStreet', members: ['herminia', 'peliqueiro', 'guia', 'chelo'] },
  { label: 'groupSea', members: ['centola', 'polbo', 'necoras', 'berberechos', 'percebes', 'navallas', 'marea', 'vento', 'nasas'] },
  { label: 'groupTown', members: ['balbina', 'remedios', 'fuco', 'moncho', 'pintor', 'charcos', 'pementos', 'lector', 'farol', 'saba', 'muino', 'ferreiro', 'arqueologa', 'bola', 'luces', 'gargola', 'paraugas'] },
  { label: 'groupHelp', members: ['farruco', 'quico'] },
];

const HOW_TO_PASS: Record<NeighbourId, readonly Verb[]> = {
  xabaril: ['run', 'use'],
  cans: ['run', 'use'],
  herminia: ['use'],
  peliqueiro: ['run'],
  chelo: ['run'],
  centola: ['wait', 'under'],
  polbo: ['still'],
  necoras: ['wait', 'jump'],
  berberechos: ['jump'],
  percebes: ['wait'],
  navallas: ['jump', 'wait'],
  balbina: ['wait'],
  remedios: ['wait', 'jump'],
  fuco: ['jump', 'wait'],
  moncho: ['jump', 'wait'],
  pementos: ['wait'],
  lector: ['jump', 'wait'],
  marea: ['wait'],
  charcos: ['jump'],
  vento: ['wait'],
  farol: ['still'],
  saba: ['wait', 'under'],
  nasas: ['jump', 'wait'],
  bola: ['wait'],
  luces: ['jump', 'wait'],
  sebesaurio: ['run', 'use'],
  gargola: ['wait'],
  paraugas: ['jump', 'wait'],
  guia: ['run'],
  tuna: ['run', 'use'],
  pintor: ['jump', 'wait'],
  evaristo: ['run', 'use'],
  muino: ['wait'],
  ferreiro: ['wait'],
  arqueologa: ['still'],
  guerreiro: ['run', 'use'],
  farruco: ['use'],
  quico: ['look'],
};

export function homesOf(id: NeighbourId): MapId[] {
  return PLAYABLE_MAPS.filter((map) => {
    const { chasers, bosses, sea, town, helpers } = rulesOf(map).cast;
    return [chasers, bosses, sea, town, helpers].flat(2).some((kind) => shownAs(map, kind) === id);
  });
}

export function mapsWithSlopes(): MapId[] {
  return PLAYABLE_MAPS.filter((map) => rulesOf(map).relief !== null);
}

export function mapsWithCoffee(): MapId[] {
  return PLAYABLE_MAPS.filter((map) => rulesOf(map).hasTurbos);
}

export function mapsWithSlides(): MapId[] {
  return PLAYABLE_MAPS.filter((map) => rulesOf(map).slides);
}

export function verbsFor(id: string): readonly Verb[] {
  return Object.hasOwn(HOW_TO_PASS, id) ? HOW_TO_PASS[id as NeighbourId] : [];
}
