import type { Messages } from '../i18n/messages';
import type { UseMeaning } from '../shell/neighbourhood';
import type { ItemId } from '../sim/tricks/types';
import { icon, type IconName, ICONS } from './dom';
import { itemDrawing } from './drawings/items';

type Meaning = { icon: IconName; label: keyof Messages } | { item: ItemId | 'slap'; label: keyof Messages };

export const MEANINGS: Record<UseMeaning, Meaning> = {
  shout: { icon: 'shout', label: 'shout' },
  greet: { icon: 'use', label: 'greet' },
  playIt: { icon: 'note', label: 'playIt' },
  throw: { icon: 'throw', label: 'throwIt' },
  slap: { item: 'slap', label: 'slap' },
  itemWaits: { icon: 'wait', label: 'itemWaits' },
  nobodyInRange: { icon: 'look', label: 'nobodyInRange' },
  badSpot: { icon: 'cross', label: 'badSpot' },
  nobodyLeft: { icon: 'cross', label: 'nobodyLeft' },
  queimada: { item: 'queimada', label: 'queimadaVerb' },
  paraugas: { item: 'paraugas', label: 'paraugasVerb' },
  allo: { item: 'allo', label: 'alloVerb' },
  herbas: { item: 'herbas', label: 'herbasVerb' },
  pemento: { item: 'pemento', label: 'pementoVerb' },
  platano: { item: 'platano', label: 'platanoVerb' },
  orballo: { item: 'orballo', label: 'orballoVerb' },
  vieira: { item: 'vieira', label: 'throwIt' },
  tinta: { item: 'tinta', label: 'tintaVerb' },
  polbo: { item: 'polbo', label: 'throwIt' },
  gesture: { icon: 'stars', label: 'use' },
};

export function pictureOf(meaning: UseMeaning): SVGSVGElement {
  const shown = MEANINGS[meaning];
  return 'icon' in shown ? icon(ICONS[shown.icon]) : itemDrawing(shown.item);
}
